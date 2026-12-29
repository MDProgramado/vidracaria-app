import db from '../../../config/database';
import { AuditService } from '../audit.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';

const validUuid1 = '123e4567-e89b-12d3-a456-426614174000';
const validUuid2 = '123e4567-e89b-12d3-a456-426614174001';

describe('Audit Service', () => {
  beforeEach(async () => {
    await db('audit_logs').del();
  });

  afterAll(async () => {
    await db('audit_logs').del();
  });

  itNaEmpresa('should log change asynchronously and insert into audit_logs', async () => {
    AuditService.logChange('UPDATE', 'clients', validUuid1, { name: 'Old' }, { name: 'New' }, validUuid2);

    // Wait a brief tick for fire-and-forget promise to settle
    await new Promise(resolve => setTimeout(resolve, 300));

    const logs = await AuditService.getLogs({ entity: 'clients' });
    expect(logs.length).toBeGreaterThanOrEqual(1);
    expect(logs[0].action).toBe('UPDATE');
    expect(logs[0].entity_id).toBe(validUuid1);
  });

  itNaEmpresa('should filter logs by action and user_id', async () => {
    await db('audit_logs').insert({
      company_id: '00000000-0000-4000-8000-000000000001',
      user_id: validUuid2,
      action: 'DELETE',
      entity: 'budgets',
      entity_id: validUuid1
    });

    const logs = await AuditService.getLogs({ user_id: validUuid2, action: 'DELETE' });
    expect(logs.length).toBeGreaterThanOrEqual(1);
    expect(logs[0].entity).toBe('budgets');
  });
});
