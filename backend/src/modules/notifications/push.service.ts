import webpush from 'web-push';
import db from '../../config/database';
import { scoped, withCompany } from '../../shared/companyScope';
import { currentCompanyId } from '../../shared/companyContext';
import { logger } from '../../shared/logger';

// Chaves VAPID: vêm do .env (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).
// Nunca gere chaves em tempo de execução: cada restart invalidaria todas as inscrições.
// As chaves abaixo são só para desenvolvimento. Elas estão públicas no repositório,
// então em produção NÃO são usadas: sem chaves no .env, o push fica desligado.
const DEV_VAPID_KEYS = {
  publicKey: 'BIv7Ajk5jjTZAxAWsKJbwUmovghhoSAx76FZxQPydDYsuv5d3gyrDbtV3CL4-G_ixtq_QgUJfB7w9l2Hzj-1jYg',
  privateKey: 'WLhczMLxkiFJWe78oUCZ5-6O37shqnSDM_8BLIxw-a8',
};

const isProduction = process.env.NODE_ENV === 'production';
const hasEnvKeys = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

const vapidKeys = hasEnvKeys
  ? { publicKey: process.env.VAPID_PUBLIC_KEY as string, privateKey: process.env.VAPID_PRIVATE_KEY as string }
  : isProduction
    ? { publicKey: '', privateKey: '' }
    : { ...DEV_VAPID_KEYS };

if (!hasEnvKeys) {
  if (isProduction) {
    logger.warn('⚠️ VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY não configuradas: notificações push desligadas. Gere com: npx web-push generate-vapid-keys');
  } else {
    logger.info('ℹ️ Usando chaves VAPID de desenvolvimento. Configure VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY no .env para produção.');
  }
}

if (vapidKeys.publicKey) {
  try {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || 'mailto:contato@vidracaria.com',
      vapidKeys.publicKey,
      vapidKeys.privateKey
    );
  } catch (e: any) {
    logger.warn('Aviso VAPID setup:', e?.message);
    // Se as chaves são inválidas, anula para não entregar uma chave quebrada ao frontend.
    vapidKeys.publicKey = '';
    vapidKeys.privateKey = '';
  }
}

export const pushService = {
  getPublicKey() {
    return vapidKeys.publicKey;
  },

  async ensurePushSubscriptionsTable() {
    try {
      const exists = await db.schema.hasTable('push_subscriptions');
      if (!exists) {
        await db.schema.createTable('push_subscriptions', (table) => {
          table.uuid('id').primary().defaultTo(db.raw('gen_random_uuid()'));
          table.uuid('user_id').nullable();
          table.text('endpoint').notNullable().unique();
          table.text('p256dh').notNullable();
          table.text('auth').notNullable();
          table.text('user_agent').nullable();
          table.timestamp('created_at').defaultTo(db.fn.now());
        });
        logger.info('✅ Tabela push_subscriptions criada automaticamente.');
      }
    } catch (e: any) {
      logger.warn('Aviso ao checar tabela push_subscriptions:', e?.message);
    }
  },

  async subscribeDevice(userId: string | null, subscription: { endpoint: string; keys: { p256dh: string; auth: string } }, userAgent?: string) {
    await this.ensurePushSubscriptionsTable();
    const { endpoint, keys } = subscription;
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      throw new Error('Assinatura Push inválida');
    }

    // O endpoint é único no sistema (é do navegador). Com a trava, a empresa
    // do contexto não enxerga a inscrição que o mesmo navegador fez em outra
    // vidraçaria. A função do banco libera esse endpoint antes (etapa 4).
    await db.raw('SELECT app_liberar_endpoint_push(?)', [endpoint]);

    const existing = await db('push_subscriptions').where('endpoint', endpoint).first();
    if (existing) {
      // Quem entrou por último nesse navegador passa a ser o dono da inscrição.
      await db('push_subscriptions').where('endpoint', endpoint).update({
        company_id: currentCompanyId(),
        user_id: userId || null,
        p256dh: keys.p256dh,
        auth: keys.auth,
        user_agent: userAgent || null,
        created_at: new Date(),
      });
      return existing;
    }

    const [inserted] = await db('push_subscriptions').insert(withCompany({
      user_id: userId || null,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      user_agent: userAgent || null,
    })).returning('*');

    return inserted;
  },

  async unsubscribeDevice(endpoint: string) {
    await scoped('push_subscriptions').where('endpoint', endpoint).delete();
  },

  /**
   * Envia o push só para os aparelhos inscritos na empresa. Recebe a empresa
   * explícita porque também roda fora de requisição (alerta diário).
   */
  async sendPushToCompany(companyId: string, payload: { title: string; message: string; link?: string; icon?: string }) {
    // Sem chaves VAPID (produção sem .env), o push está desligado.
    if (!vapidKeys.publicKey) return;
    try {
      const subscriptions = await db('push_subscriptions').where('company_id', companyId);
      if (!subscriptions || subscriptions.length === 0) return;

      const pushPayload = JSON.stringify({
        title: payload.title,
        body: payload.message,
        link: payload.link || '/finance',
        icon: payload.icon || '/favicon.svg',
        badge: '/favicon.svg',
        tag: `notif-${Date.now()}`,
      });

      const sendPromises = subscriptions.map(async (sub) => {
        const pushSubscription = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        };

        try {
          await webpush.sendNotification(pushSubscription, pushPayload);
        } catch (err: any) {
          // If subscription has expired or unsubscribed (404, 410), clean it from DB
          if (err.statusCode === 404 || err.statusCode === 410) {
            logger.info(`🧹 Removendo assinatura Push expirada: ${sub.endpoint.slice(0, 30)}...`);
            await db('push_subscriptions').where('id', sub.id).delete();
          } else {
            logger.error(`Erro no envio de Web Push: ${err?.message}`);
          }
        }
      });

      await Promise.allSettled(sendPromises);
    } catch (error: any) {
      logger.error('Erro ao processar envios de Web Push:', error?.message);
    }
  },
};
