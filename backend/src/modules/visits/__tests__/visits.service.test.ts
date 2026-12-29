import db from '../../../config/database';
import { visitService } from '../visits.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';

// NOTE: jest.mock() is hoisted above variable declarations, so we must NOT reference
// outer const/let inside the factory. Use inline string literals instead.
const validUuid1 = '123e4567-e89b-12d3-a456-426614174000';
const validUuid2 = '123e4567-e89b-12d3-a456-426614174001';

jest.mock('../../../config/database', () => {
  const MOCK_UUID = '123e4567-e89b-12d3-a456-426614174000';
  const mTrx = jest.fn(() => mTrx) as any;
  mTrx.insert = jest.fn().mockReturnValue({
    returning: jest.fn().mockResolvedValue([{ id: MOCK_UUID }])
  });
  mTrx.where = jest.fn().mockReturnThis();
  mTrx.first = jest.fn().mockResolvedValue({ id: MOCK_UUID, obs: '' });
  mTrx.update = jest.fn().mockResolvedValue([1]);

  const mDb = jest.fn(() => mDb) as any;
  mDb.transaction = jest.fn((cb: any) => cb(mTrx));
  mDb.insert = jest.fn().mockReturnValue({
    returning: jest.fn().mockResolvedValue([{ id: MOCK_UUID }])
  });
  mDb.where = jest.fn().mockReturnThis();
  // Conferência do orçamento/OS na empresa (etapa 2c1): o registro existe.
  mDb.first = jest.fn().mockResolvedValue({ id: MOCK_UUID });
  mDb.orderBy = jest.fn().mockResolvedValue([{ id: MOCK_UUID }]);
  // Conferência dos membros da equipe na empresa (etapa 2c2): o membro existe.
  mDb.whereIn = jest.fn().mockReturnThis();
  mDb.select = jest.fn().mockResolvedValue([{ id: '123e4567-e89b-12d3-a456-426614174001' }]);
  return {
    __esModule: true,
    default: mDb
  };
});

describe('Visits Service', () => {
  itNaEmpresa('should schedule a visit', async () => {
    const res = await visitService.scheduleVisit({
      budget_id: validUuid1,
      event_type: 'VISITA_TECNICA',
      start_time: '2026-08-01T10:00:00Z',
      end_time: '2026-08-01T11:00:00Z',
      team_member_ids: [validUuid2],
      address: 'Rua Teste 123'
    });
    expect(res).toBeDefined();
    expect(res.id).toBe(validUuid1);
  });

  itNaEmpresa('should get visits by budget', async () => {
    const res = await visitService.getVisitsByBudget(validUuid1);
    expect(res).toHaveLength(1);
  });

  itNaEmpresa('should register measurement without variance warning', async () => {
    const res = await visitService.registerMeasurement(validUuid1, {
      measurer_id: validUuid2,
      original_width: 100,
      original_height: 100,
      real_width: 100,
      real_height: 100
    }, ['photo.png']);

    expect(res.needsRecalculation).toBe(false);
  });

  itNaEmpresa('should flag recalculation if measurement variance > 5%', async () => {
    const res = await visitService.registerMeasurement(validUuid1, {
      measurer_id: validUuid2,
      original_width: 100,
      original_height: 100,
      real_width: 120,
      real_height: 100
    }, []);

    expect(res.needsRecalculation).toBe(true);
    expect(res.variancePct).toBeGreaterThan(5);
  });

  itNaEmpresa('should schedule an installation visit (INSTALACAO event_type)', async () => {
    const res = await visitService.scheduleVisit({
      order_id: validUuid1,
      event_type: 'INSTALACAO',
      start_time: '2026-08-01T10:00:00Z',
      end_time: '2026-08-01T11:00:00Z',
      team_member_ids: [validUuid2],
      address: 'Rua Teste 123'
    });
    expect(res).toBeDefined();
  });

  itNaEmpresa('should register measurement without original dimensions (no variance calculated)', async () => {
    const res = await visitService.registerMeasurement(validUuid1, {
      measurer_id: validUuid2,
      real_width: 100,
      real_height: 100
    }, []);

    expect(res.needsRecalculation).toBe(false);
    expect(res.variancePct).toBe(0);
  });
});
