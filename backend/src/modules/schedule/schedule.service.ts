import db from '../../config/database';
import { CreateScheduleEventSchema, UpdateScheduleEventSchema, MoveScheduleEventSchema } from './schedule.schema';

export const scheduleService = {
  async listEvents(filters: { start?: string, end?: string, team_member_id?: string, status?: string }) {
    let query = db('schedule_events')
      .leftJoin('work_orders', 'schedule_events.order_id', 'work_orders.id')
      .leftJoin('budgets as order_budgets', 'work_orders.budget_id', 'order_budgets.id')
      .leftJoin('clients as order_clients', 'order_budgets.client_id', 'order_clients.id')
      .leftJoin('budgets', 'schedule_events.budget_id', 'budgets.id')
      .leftJoin('clients as budget_clients', 'budgets.client_id', 'budget_clients.id')
      .select(
        'schedule_events.*',
        'work_orders.number as order_number',
        'work_orders.status as order_status',
        'budgets.number as budget_number',
        'order_budgets.number as order_budget_number',
        db.raw('COALESCE(order_clients.name, budget_clients.name) as client_name')
      )
      .whereNull('schedule_events.deleted_at')
      .orderBy('start_time', 'asc');

    if (filters.start) {
      query = query.where('start_time', '>=', filters.start);
    }
    if (filters.end) {
      query = query.where('end_time', '<=', filters.end);
    }
    if (filters.team_member_id) {
      query = query.whereRaw('? = ANY(team_member_ids)', [filters.team_member_id]);
    }

    const events = await query;
    return events;
  },

  async checkConflicts(start: string, end: string, teamMemberIds: string[], excludeEventId?: string) {
    if (!teamMemberIds || teamMemberIds.length === 0) return [];

    let query = db('schedule_events')
      .whereNull('deleted_at')
      .where('start_time', '<', end)
      .where('end_time', '>', start)
      .whereRaw('team_member_ids && ?::uuid[]', [teamMemberIds]);

    if (excludeEventId) {
      query = query.whereNot('id', excludeEventId);
    }

    return await query;
  },

  async createEvent(data: any, force: boolean = false) {
    const validated = CreateScheduleEventSchema.parse(data);

    // Business Rules Validation
    // O evento nasce na empresa da OS ou do orçamento (etapa 2b; o filtro do módulo é da 2c).
    let companyId: string | undefined;
    if (validated.event_type === 'INSTALL') {
      const order = await db('work_orders').where({ id: validated.order_id, deleted_at: null }).first();
      if (!order) throw new Error('Ordem de serviço não encontrada.');
      companyId = order.company_id;
      if (order.status !== 'PRONTO_PARA_INSTALACAO' && order.status !== 'EM_INSTALACAO') {
        throw new Error('A OS deve estar em PRONTO_PARA_INSTALACAO para agendar instalação.');
      }
    } else if (validated.event_type === 'VISIT') {
      const budget = await db('budgets').where({ id: validated.budget_id, deleted_at: null }).first();
      if (!budget) throw new Error('Orçamento não encontrado.');
      companyId = budget.company_id;
      if (budget.status !== 'AGUARDANDO_MEDICAO' && budget.status !== 'EM_ELABORACAO') {
        throw new Error('O orçamento deve estar em AGUARDANDO_MEDICAO para agendar visita.');
      }
    }

    // Conflict checking
    if (!force) {
      const conflicts = (await this.checkConflicts(validated.start_time, validated.end_time, validated.team_member_ids)) || [];
      if (conflicts.length > 0) {
        throw new Error('CONFLITO_AGENDA: Há conflito de horário para um ou mais membros da equipe selecionados.');
      }
    }

    const [event] = await db('schedule_events')
      .insert(companyId ? { ...validated, company_id: companyId } : validated)
      .returning('*');
    return event;
  },

  async updateEvent(id: string, data: any, force: boolean = false) {
    const validated = UpdateScheduleEventSchema.parse(data);
    const existing = await db('schedule_events').where('id', id).first();
    if (!existing) throw new Error('Evento não encontrado');

    const start = validated.start_time || existing.start_time;
    const end = validated.end_time || existing.end_time;
    const team = validated.team_member_ids || existing.team_member_ids;

    if (!force) {
      const conflicts = await this.checkConflicts(start, end, team, id);
      if (conflicts.length > 0) {
        throw new Error('CONFLITO_AGENDA: Há conflito de horário para um ou mais membros da equipe selecionados.');
      }
    }

    const [updated] = await db('schedule_events')
      .where('id', id)
      .update({ ...validated, updated_at: new Date() })
      .returning('*');

    return updated;
  },

  async deleteEvent(id: string) {
    await db('schedule_events').where('id', id).del();
  },

  async moveEvent(id: string, data: any) {
    const validated = MoveScheduleEventSchema.parse(data);
    return await this.updateEvent(id, { start_time: validated.start_time, end_time: validated.end_time }, validated.force);
  },

  async getPendingTasks() {
    // Busca TODOS os orçamentos ativos (não recusados, não deletados) para o dropdown de Visita
    // Não filtramos por "sem evento" pois o usuário pode precisar agendar uma segunda visita
    const pendingVisits = await db('budgets')
      .join('clients', 'budgets.client_id', 'clients.id')
      .whereNotIn('budgets.status', ['RECUSADO', 'APROVADO_OS_GERADA'])
      .whereNull('budgets.deleted_at')
      .whereNull('clients.deleted_at')
      .select(
        'budgets.*',
        'clients.name as client_name',
        'clients.billing_street',
        'clients.billing_number',
        'clients.billing_neighborhood',
        'clients.billing_city',
        'clients.billing_state'
      )
      .orderBy('budgets.created_at', 'desc')
      .limit(50);

    // Busca TODAS as OS ativas (não finalizadas, não deletadas) para o dropdown de Instalação
    // Inclui as que já têm evento pois podem precisar de reagendamento
    const pendingInstalls = await db('work_orders')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .join('clients', 'budgets.client_id', 'clients.id')
      .whereNotIn('work_orders.status', ['FINALIZADO'])
      .whereNull('work_orders.deleted_at')
      .whereNull('budgets.deleted_at')
      .whereNull('clients.deleted_at')
      .select(
        'work_orders.*',
        'clients.name as client_name',
        'clients.billing_street',
        'clients.billing_number',
        'clients.billing_neighborhood',
        'clients.billing_city',
        'clients.billing_state'
      )
      .orderBy('work_orders.created_at', 'desc')
      .limit(50);

    return { pendingVisits, pendingInstalls };
  }
};
