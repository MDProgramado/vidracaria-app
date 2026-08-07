import db from '../../../config/database';
import { AuditService } from '../audit.service';

const validUuid1 = '123e4567-e89b-12d3-a456-426614174000';
const validUuid2 = '123e4567-e89b-12d3-a456-426614174001';

describe('Audit Service', () => {
  beforeEach(async () => {
    await db('audit_logs').del();
  });

  afterAll(async () => {
    await db('audit_logs').del();
  });

  it('should log change asynchronously and insert into audit_logs', async () => {
    AuditService.logChange('UPDATE', 'clients', validUuid1, { name: 'Old' }, { name: 'New' }, validUuid2);

    // Wait a brief tick for fire-and-forget promise to settle
    await new Promise(resolve => setTimeout(resolve, 300));

    const logs = await AuditService.getLogs({ entity: 'clients' });
    expect(logs.length).toBeGreaterThanOrEqual(1);
    expect(logs[0].action).toBe('UPDATE');
    expect(logs[0].entity_id).toBe(validUuid1);
  });

  it('should filter logs by action and user_id', async () => {
    await db('audit_logs').insert({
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
