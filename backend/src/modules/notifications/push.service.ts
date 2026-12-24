import webpush from 'web-push';
import db from '../../config/database';
import { logger } from '../../shared/logger';

// VAPID keys: always use stable env-provided or dev-mode stable keys.
// IMPORTANT: never call generateVAPIDKeys() at runtime — it creates new
// keys every restart, invalidating all existing push subscriptions.
const vapidKeys = {
  publicKey: process.env.VAPID_PUBLIC_KEY || 'BIv7Ajk5jjTZAxAWsKJbwUmovghhoSAx76FZxQPydDYsuv5d3gyrDbtV3CL4-G_ixtq_QgUJfB7w9l2Hzj-1jYg',
  privateKey: process.env.VAPID_PRIVATE_KEY || 'WLhczMLxkiFJWe78oUCZ5-6O37shqnSDM_8BLIxw-a8',
};

if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
  if (process.env.NODE_ENV === 'production') {
    logger.warn('⚠️ VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY não configuradas. Push notifications podem falhar em produção. Execute: web-push generate-vapid-keys');
  } else {
    logger.info('ℹ️ Usando VAPID keys estáveis de desenvolvimento. Configure VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY no .env para produção.');
  }
}

try {
  webpush.setVapidDetails(
    'mailto:contato@vidracaria.com',
    vapidKeys.publicKey,
    vapidKeys.privateKey
  );
} catch (e: any) {
  logger.warn('Aviso VAPID setup:', e?.message);
  // Se as chaves são inválidas, anula para não entregar uma chave quebrada ao frontend.
  vapidKeys.publicKey = '';
  vapidKeys.privateKey = '';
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

    const existing = await db('push_subscriptions').where('endpoint', endpoint).first();
    if (existing) {
      await db('push_subscriptions').where('endpoint', endpoint).update({
        user_id: userId || null,
        p256dh: keys.p256dh,
        auth: keys.auth,
        user_agent: userAgent || null,
        created_at: new Date(),
      });
      return existing;
    }

    const [inserted] = await db('push_subscriptions').insert({
      user_id: userId || null,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      user_agent: userAgent || null,
    }).returning('*');

    return inserted;
  },

  async unsubscribeDevice(endpoint: string) {
    await db('push_subscriptions').where('endpoint', endpoint).delete();
  },

  async sendPushToAll(payload: { title: string; message: string; link?: string; icon?: string }) {
    try {
      const subscriptions = await db('push_subscriptions');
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
