import cron from 'node-cron';
import { notificationsService } from '../notifications/notifications.service';
import { logger } from '../../shared/logger';
import { Decimal } from 'decimal.js';
import { scoped } from '../../shared/companyScope';
import { paraCadaEmpresa } from '../../shared/jobsDaEmpresa';

/**
 * Roda fora de requisição (node-cron), empresa por empresa (etapa 3b): com a
 * trava do banco, uma consulta sem empresa no contexto não vê nenhuma OS. Cada
 * aviso nasce na empresa da própria OS.
 *
 * Helper: query OS with outstanding balance, filtered by a raw date condition.
 */
async function fetchOverdueRows(dateCondition: string, dateParam: string) {
  return scoped('work_orders')
    .join('budgets', 'work_orders.budget_id', 'budgets.id')
    .join('clients', 'budgets.client_id', 'clients.id')
    .leftJoin('payments', 'work_orders.id', 'payments.order_id')
    .whereNull('work_orders.deleted_at')
    .whereNot('work_orders.status', 'FINALIZADO')
    .whereRaw(dateCondition, [dateParam])
    .select(
      'work_orders.id',
      'work_orders.company_id',
      'work_orders.number as order_number',
      'budgets.total',
      'clients.name as client_name'
    )
    .sum('payments.amount as total_paid')
    .groupBy(
      'work_orders.id',
      'work_orders.company_id',
      'work_orders.number',
      'budgets.total',
      'clients.id',
      'clients.name'
    );
}

/**
 * Verifica diariamente (08:00):
 *  1. OSs vencidas (due_date < hoje) com saldo devedor — WARNING de vencimento
 *  2. OSs com vencimento em 3 dias — WARNING preventivo
 * Cria notificação no sistema + push para cada uma.
 * Evita duplicatas no mesmo dia.
 */
export async function runDueDateAlerts(): Promise<void> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayStr = today.toISOString().slice(0, 10);

  // Date 3 days from now (for advance warning)
  const alertDate = new Date(today);
  alertDate.setDate(alertDate.getDate() + 3);
  const alertDateStr = alertDate.toISOString().slice(0, 10);

  logger.info(`⏰ [DueDateAlert] Verificando vencimentos para ${todayStr} (atrasadas) e ${alertDateStr} (3 dias)...`);

  let alertCount = 0;

  try {
    await paraCadaEmpresa('DueDateAlert', async () => {
      alertCount += await alertasDaEmpresa(todayStr, alertDateStr);
    });
    logger.info(`⏰ [DueDateAlert] ${alertCount} alerta(s) de vencimento criado(s).`);
  } catch (err: any) {
    logger.error(`⏰ [DueDateAlert] Erro ao verificar vencimentos: ${err?.message}`);
  }
}

/** Os avisos de uma empresa (a do contexto). Devolve quantos foram criados. */
async function alertasDaEmpresa(todayStr: string, alertDateStr: string): Promise<number> {
  let alertCount = 0;
  {
    // ────────────────────────────────────────────────────────────
    // 1. OSs ATRASADAS (due_date < hoje)
    // ────────────────────────────────────────────────────────────
    const overdueRows = await fetchOverdueRows(
      'DATE(work_orders.due_date) < ?',
      todayStr
    );

    for (const row of overdueRows) {
      const total   = new Decimal(row.total    || 0);
      const paid    = new Decimal(row.total_paid || 0);
      const balance = total.minus(paid);

      if (balance.lte(0)) continue;

      // Dedup: skip if already notified today for this OS
      const alreadyNotified = await scoped('notifications')
        .whereRaw(`link = ? AND DATE(created_at) = ?`, ['/finance', todayStr])
        .where('message', 'like', `%OS #${row.order_number || ''}%`)
        .where('title', 'like', `%Atrasada%`)
        .first();

      if (alreadyNotified) continue;

      const osNum = row.order_number
        ? `#${String(row.order_number).padStart(4, '0')}`
        : `#${row.id.substring(0, 6)}`;

      await notificationsService.createNotification({
        title: '🔴 OS Atrasada',
        message: `OS ${osNum} — ${row.client_name} está atrasada. Saldo devedor: R$ ${balance.toFixed(2)}`,
        type: 'WARNING',
        link: '/finance',
        company_id: row.company_id,
      });

      alertCount++;
    }

    // ────────────────────────────────────────────────────────────
    // 2. OSs com vencimento em 3 dias
    // ────────────────────────────────────────────────────────────
    const dueSoonRows = await fetchOverdueRows(
      'DATE(work_orders.due_date) = ?',
      alertDateStr
    );

    for (const row of dueSoonRows) {
      const total   = new Decimal(row.total    || 0);
      const paid    = new Decimal(row.total_paid || 0);
      const balance = total.minus(paid);

      if (balance.lte(0)) continue;

      const alreadyNotified = await scoped('notifications')
        .whereRaw(`link = ? AND DATE(created_at) = ?`, ['/finance', todayStr])
        .where('message', 'like', `%OS #${row.order_number || ''}%`)
        .where('title', 'like', `%3 Dias%`)
        .first();

      if (alreadyNotified) continue;

      const osNum = row.order_number
        ? `#${String(row.order_number).padStart(4, '0')}`
        : `#${row.id.substring(0, 6)}`;

      await notificationsService.createNotification({
        title: '⚠️ Vencimento em 3 Dias',
        message: `OS ${osNum} — ${row.client_name} vence em 3 dias. Saldo: R$ ${balance.toFixed(2)}`,
        type: 'WARNING',
        link: '/finance',
        company_id: row.company_id,
      });

      alertCount++;
    }

  }
  return alertCount;
}

export function startDueDateAlertJob(): void {
  // Executa todos os dias às 08:00
  cron.schedule('0 8 * * *', runDueDateAlerts);
  logger.info('⏰ Alerta automático de vencimento registrado (08:00 todos os dias).');
}
