import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { AuditPage } from '../AuditPage';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../../../services/api', () => ({ api }));

const LINHA = { user_id: 'u1', action: 'POST', entity: 'suporte', entity_id: '/api/clients', old_values: null, new_values: { status: 201 }, created_at: '2026-12-31T12:00:00.000Z' };

describe('AuditPage', () => {
  afterEach(cleanup);

  it('marca as gravações do suporte da plataforma', async () => {
    api.get.mockResolvedValue({ data: [{ ...LINHA, id: 1, support_by: 'admin-1' }, { ...LINHA, id: 2, support_by: null, entity: 'clients' }] });
    render(<AuditPage />);
    const doSuporte = (await screen.findByText('#1')).closest('tr')!;
    const comum = screen.getByText('#2').closest('tr')!;
    expect(within(doSuporte).getByText('Suporte')).toBeInTheDocument();
    expect(within(comum).queryByText('Suporte')).not.toBeInTheDocument();
  });
});
