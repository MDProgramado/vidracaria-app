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
        db.raw('COALESCE(order_clients.name, budget_clients.name) as client_name')
      )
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
    if (validated.event_type === 'INSTALL') {
      const order = await db('work_orders').where('id', validated.order_id).whereNull('deleted_at').first();
      if (!order) throw new Error('Ordem de serviço não encontrada.');
    } else if (validated.event_type === 'VISIT') {
      const budget = await db('budgets').where('id', validated.budget_id).whereNull('deleted_at').first();
      if (!budget) throw new Error('Orçamento não encontrado.');
    }

    // Conflict checking
    if (!force) {
      const conflicts = await this.checkConflicts(validated.start_time, validated.end_time, validated.team_member_ids);
      if (conflicts.length > 0) {
        throw new Error('CONFLITO_AGENDA: Há conflito de horário para um ou mais membros da equipe selecionados.');
      }
    }

    const [event] = await db('schedule_events').insert(validated).returning('*');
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
    // Busca orçamentos para visita (incluindo AGUARDANDO_MEDICAO, MEDICAO_REALIZADA e demais orçamentos ativos)
    let pendingVisits = await db('budgets')
      .leftJoin('schedule_events', function() {
        this.on('budgets.id', '=', 'schedule_events.budget_id')
            .andOn('schedule_events.event_type', '=', db.raw('?', ['VISIT']));
      })
      .join('clients', 'budgets.client_id', 'clients.id')
      .whereNotIn('budgets.status', ['RECUSADO'])
      .whereNull('budgets.deleted_at')
      .whereNull('clients.deleted_at')
      .whereNull('schedule_events.id')
      .select(
        'budgets.*',
        'clients.name as client_name',
        'clients.billing_street',
        'clients.billing_number',
        'clients.billing_neighborhood',
        'clients.billing_city',
        'clients.billing_state'
      );

    // Fallback: se não houver sem evento atrelado, buscar todos os orçamentos não excluídos
    if (pendingVisits.length === 0) {
      pendingVisits = await db('budgets')
        .join('clients', 'budgets.client_id', 'clients.id')
        .whereNotIn('budgets.status', ['RECUSADO'])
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
        );
    }

    // Busca OS para instalação (PRONTO_PARA_INSTALACAO e demais OS não finalizadas)
    let pendingInstalls = await db('work_orders')
      .leftJoin('schedule_events', function() {
        this.on('work_orders.id', '=', 'schedule_events.order_id')
            .andOn('schedule_events.event_type', '=', db.raw('?', ['INSTALL']));
      })
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .join('clients', 'budgets.client_id', 'clients.id')
      .whereNot('work_orders.status', 'FINALIZADO')
      .whereNull('work_orders.deleted_at')
      .whereNull('budgets.deleted_at')
      .whereNull('clients.deleted_at')
      .whereNull('schedule_events.id')
      .select(
        'work_orders.*',
        'clients.name as client_name',
        'clients.billing_street',
        'clients.billing_number',
        'clients.billing_neighborhood',
        'clients.billing_city',
        'clients.billing_state'
      );

    // Fallback: se não houver sem evento atrelado, buscar todas as OS ativas
    if (pendingInstalls.length === 0) {
      pendingInstalls = await db('work_orders')
        .join('budgets', 'work_orders.budget_id', 'budgets.id')
        .join('clients', 'budgets.client_id', 'clients.id')
        .whereNot('work_orders.status', 'FINALIZADO')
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
        );
    }

    return { pendingVisits, pendingInstalls };
  }
};
