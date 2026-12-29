import { scheduleService } from '../schedule.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';

// Only mock the DB, NOT the schema (to preserve schedule.schema.ts branch coverage)
jest.mock('../../../config/database', () => {
  const mockDb: any = jest.fn();
  return mockDb;
});

import db from '../../../config/database';

// Valid UUIDs for Zod schema validation
const UUID1 = '550e8400-e29b-41d4-a716-446655440000';
const UUID2 = '550e8400-e29b-41d4-a716-446655440001';
const UUID3 = '550e8400-e29b-41d4-a716-446655440002';

// Helper: creates a thenable chain that resolves to resolveValue
function makeChain(resolveValue: any, extraMethods: any = {}) {
  const p = Array.isArray(resolveValue) ? Promise.resolve(resolveValue) : Promise.resolve(resolveValue);
  const chain: any = {
    where: jest.fn().mockReturnThis(),
    whereNull: jest.fn().mockReturnThis(),
    whereNot: jest.fn().mockReturnThis(),
    whereRaw: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    del: jest.fn().mockResolvedValue(1),
    returning: jest.fn().mockResolvedValue([{ id: 'ev-new' }]),
    first: jest.fn().mockResolvedValue(null),
    then: p.then.bind(p),
    catch: p.catch.bind(p),
    ...extraMethods,
  };
  return chain;
}

describe('ScheduleService Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('checkConflicts', () => {
    itNaEmpresa('returns empty array when teamMemberIds is empty', async () => {
      const result = await scheduleService.checkConflicts('2026-08-01T10:00:00Z', '2026-08-01T11:00:00Z', []);
      expect(result).toEqual([]);
    });

    itNaEmpresa('returns empty array when teamMemberIds is null', async () => {
      const result = await scheduleService.checkConflicts('2026-08-01T10:00:00Z', '2026-08-01T11:00:00Z', null as any);
      expect(result).toEqual([]);
    });

    itNaEmpresa('applies excludeEventId filter when provided', async () => {
      const conflicts: any[] = [];
      const chain = makeChain(conflicts);
      (db as any).mockReturnValue(chain);

      await scheduleService.checkConflicts('2026-08-01T10:00:00Z', '2026-08-01T11:00:00Z', [UUID1], 'ev-exclude');

      expect(chain.whereNot).toHaveBeenCalledWith('id', 'ev-exclude');
    });

    itNaEmpresa('does NOT apply excludeEventId when not provided', async () => {
      const chain = makeChain([]);
      (db as any).mockReturnValue(chain);

      await scheduleService.checkConflicts('2026-08-01T10:00:00Z', '2026-08-01T11:00:00Z', [UUID1]);

      expect(chain.whereNot).not.toHaveBeenCalled();
    });
  });

  describe('createEvent - schema validation errors', () => {
    itNaEmpresa('throws ZodError when event_type is missing', async () => {
      await expect(scheduleService.createEvent({
        budget_id: UUID1,
        start_time: '2026-08-01T10:00:00.000Z',
        end_time: '2026-08-01T11:00:00.000Z',
      })).rejects.toThrow();
    });

    itNaEmpresa('throws ZodError when no budget_id or order_id provided', async () => {
      await expect(scheduleService.createEvent({
        event_type: 'VISIT',
        start_time: '2026-08-01T10:00:00.000Z',
        end_time: '2026-08-01T11:00:00.000Z',
      })).rejects.toThrow();
    });
  });

  describe('createEvent - business rule validations', () => {
    const baseVisitData = {
      event_type: 'VISIT' as const,
      budget_id: UUID1,
      order_id: UUID2,
      start_time: '2026-08-01T10:00:00.000Z',
      end_time: '2026-08-01T11:00:00.000Z',
      team_member_ids: [UUID3],
    };

    const baseInstallData = {
      event_type: 'INSTALL' as const,
      order_id: UUID1,
      budget_id: UUID2,
      start_time: '2026-08-01T10:00:00.000Z',
      end_time: '2026-08-01T11:00:00.000Z',
      team_member_ids: [UUID3],
    };

    itNaEmpresa('throws when INSTALL order not found', async () => {
      const chain = makeChain(null, { first: jest.fn().mockResolvedValue(null) });
      (db as any).mockReturnValue(chain);

      await expect(scheduleService.createEvent(baseInstallData)).rejects.toThrow('Ordem de serviço não encontrada');
    });

    itNaEmpresa('throws when INSTALL order has wrong status', async () => {
      const chain = makeChain(null, {
        first: jest.fn().mockResolvedValue({ id: UUID1, status: 'AGUARDANDO_COMPRA' })
      });
      (db as any).mockReturnValue(chain);

      await expect(scheduleService.createEvent(baseInstallData)).rejects.toThrow('PRONTO_PARA_INSTALACAO');
    });

    itNaEmpresa('throws when VISIT budget not found', async () => {
      const chain = makeChain(null, { first: jest.fn().mockResolvedValue(null) });
      (db as any).mockReturnValue(chain);

      await expect(scheduleService.createEvent(baseVisitData)).rejects.toThrow('Orçamento não encontrado');
    });

    itNaEmpresa('throws when VISIT budget has wrong status', async () => {
      const chain = makeChain(null, {
        first: jest.fn().mockResolvedValue({ id: UUID1, status: 'APROVADO' })
      });
      (db as any).mockReturnValue(chain);

      await expect(scheduleService.createEvent(baseVisitData)).rejects.toThrow('AGUARDANDO_MEDICAO');
    });

    itNaEmpresa('throws CONFLITO_AGENDA when conflicts exist and force=false', async () => {
      // Call 1: budget lookup → valid budget
      const budgetChain = makeChain(null, {
        first: jest.fn().mockResolvedValue({ id: UUID1, status: 'AGUARDANDO_MEDICAO' })
      });
      // Call 2: a OS do corpo é da empresa → acha. Call 3: o membro é da empresa (etapa 2c2).
      // Call 4: conflict check → returns conflicts
      const membersChain = makeChain(null, { whereIn: jest.fn().mockReturnThis(), select: jest.fn().mockResolvedValue([{ id: UUID3 }]) });
      const conflictChain = makeChain([{ id: 'conflict-1' }]);

      let callCount = 0;
      (db as any).mockImplementation(() => {
        callCount++;
        if (callCount <= 2) return budgetChain;
        return callCount === 3 ? membersChain : conflictChain;
      });

      await expect(scheduleService.createEvent(baseVisitData, false)).rejects.toThrow('CONFLITO_AGENDA');
    });

    itNaEmpresa('skips conflict check when force=true', async () => {
      // Budget lookup → valid
      const budgetChain = makeChain(null, {
        first: jest.fn().mockResolvedValue({ id: UUID1, status: 'AGUARDANDO_MEDICAO' })
      });
      // Insert → success
      const insertChain = makeChain(null, {
        insert: jest.fn().mockReturnThis(),
        returning: jest.fn().mockResolvedValue([{ id: 'ev-new', event_type: 'VISIT' }]),
      });

      // Call 2: a OS do corpo é da empresa → acha. Call 3: o membro é da empresa (etapa 2c2).
      // Call 4: insert
      const membersChain = makeChain(null, { whereIn: jest.fn().mockReturnThis(), select: jest.fn().mockResolvedValue([{ id: UUID3 }]) });
      let callCount = 0;
      (db as any).mockImplementation(() => {
        callCount++;
        if (callCount <= 2) return budgetChain;
        return callCount === 3 ? membersChain : insertChain;
      });

      const result = await scheduleService.createEvent(baseVisitData, true);
      expect(result).toEqual({ id: 'ev-new', event_type: 'VISIT' });
    });
  });

  describe('updateEvent', () => {
    itNaEmpresa('throws when event not found', async () => {
      const chain = makeChain(null, { first: jest.fn().mockResolvedValue(null) });
      (db as any).mockReturnValue(chain);

      await expect(scheduleService.updateEvent(UUID1, {})).rejects.toThrow('Evento não encontrado');
    });

    itNaEmpresa('throws CONFLITO_AGENDA on update when conflict exists and force=false', async () => {
      const existingEv = { id: UUID1, start_time: '2026-08-01T10:00:00Z', end_time: '2026-08-01T11:00:00Z', team_member_ids: [UUID3] };
      const eventChain = makeChain(null, { first: jest.fn().mockResolvedValue(existingEv) });
      const conflictChain = makeChain([{ id: 'conflict-2' }]);

      let callCount = 0;
      (db as any).mockImplementation(() => {
        callCount++;
        return callCount === 1 ? eventChain : conflictChain;
      });

      await expect(scheduleService.updateEvent(UUID1, {}, false)).rejects.toThrow('CONFLITO_AGENDA');
    });

    itNaEmpresa('updates event when force=true or no conflict exists', async () => {
      const existingEv = { id: UUID1, start_time: '2026-08-01T10:00:00Z', end_time: '2026-08-01T11:00:00Z', team_member_ids: [UUID3] };
      const eventChain = makeChain(null, { first: jest.fn().mockResolvedValue(existingEv) });
      const updateChain = makeChain(null, {
        update: jest.fn().mockReturnThis(),
        returning: jest.fn().mockResolvedValue([{ id: UUID1, title: 'Updated' }])
      });

      let callCount = 0;
      (db as any).mockImplementation(() => {
        callCount++;
        return callCount === 1 ? eventChain : updateChain;
      });

      const res = await scheduleService.updateEvent(UUID1, { title: 'Updated' }, true);
      expect(res).toEqual({ id: UUID1, title: 'Updated' });
    });
  });

  describe('moveEvent', () => {
    itNaEmpresa('calls updateEvent with new times', async () => {
      const existingEv = { id: UUID1, start_time: '2026-08-01T10:00:00Z', end_time: '2026-08-01T11:00:00Z', team_member_ids: [UUID3] };
      const eventChain = makeChain(null, { first: jest.fn().mockResolvedValue(existingEv) });
      const updateChain = makeChain(null, {
        update: jest.fn().mockReturnThis(),
        returning: jest.fn().mockResolvedValue([{ id: UUID1, start_time: '2026-08-02T10:00:00.000Z' }])
      });

      let callCount = 0;
      (db as any).mockImplementation(() => {
        callCount++;
        return callCount === 1 ? eventChain : updateChain;
      });

      const res = await scheduleService.moveEvent(UUID1, {
        start_time: '2026-08-02T10:00:00.000Z',
        end_time: '2026-08-02T11:00:00.000Z',
        force: true
      });
      expect(res).toEqual({ id: UUID1, start_time: '2026-08-02T10:00:00.000Z' });
    });
  });

  describe('deleteEvent', () => {
    itNaEmpresa('deletes event without throwing', async () => {
      const chain = makeChain(null, { del: jest.fn().mockResolvedValue(1) });
      (db as any).mockReturnValue(chain);

      await expect(scheduleService.deleteEvent(UUID1)).resolves.toBeUndefined();
    });
  });
});
