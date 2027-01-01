import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SaudePage } from '../SaudePage';

const apiPlataforma = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../../../services/apiPlataforma', () => ({ apiPlataforma }));

const SAUDE = {
  status: 'ok',
  timestamp: '2026-12-31T12:00:00.000Z',
  uptime_seconds: 3600,
  version: '1.0.0',
  checks: {
    database: { status: 'ok', response_ms: 3 },
    storage: { status: 'ok', response_ms: 0, detalhe: 'Arquivos no servidor (sem S3)' },
  },
};
const METRICAS = { rpm: 2, requests_last_5m: 10, avg_latency_ms: 12, error_rate_pct: 0 };

describe('SaudePage', () => {
  afterEach(cleanup);

  it('arquivos sem S3 aparecem sem erro', async () => {
    apiPlataforma.get.mockImplementation((url: string) => Promise.resolve({ data: url === '/saude' ? SAUDE : METRICAS }));
    render(<SaudePage />);
    const texto = await screen.findByText('Arquivos no servidor (sem S3)');
    const cartao = texto.closest('li')!;
    expect(cartao.querySelector('.text-red-700')).toBeNull();
  });
});
