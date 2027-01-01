import { healthMetrics } from '../health.metrics';

describe('HealthMetrics unit tests', () => {
  it('returns zeroes when no requests recorded', () => {
    const metrics = healthMetrics.getMetrics();
    expect(metrics).toEqual({
      rpm: 0,
      response_time_ms_avg_5m: 0,
      error_rate_percentage: 0,
      requests_last_5m: 0,
      avg_latency_ms: 0,
      error_rate_pct: 0
    });
  });

  it('records requests and computes RPM, average duration, and error rate', () => {
    healthMetrics.recordRequest(100, 200);
    healthMetrics.recordRequest(200, 500); // error

    const metrics = healthMetrics.getMetrics();
    expect(metrics.response_time_ms_avg_5m).toBe(150);
    expect(metrics.error_rate_percentage).toBe(50);
    expect(metrics.rpm).toBeGreaterThan(0);
  });

  it('triggers cleanup when 100 requests recorded', () => {
    for (let i = 0; i < 105; i++) {
      healthMetrics.recordRequest(50, 200);
    }
    const metrics = healthMetrics.getMetrics();
    expect(metrics.rpm).toBeGreaterThan(0);
  });

  it('purges metrics older than 5 minutes (sliceIndex > 0 and all-expired branches)', () => {
    jest.useFakeTimers();

    // Record old metric
    healthMetrics.recordRequest(100, 200);

    // Advance time by 6 minutes
    jest.advanceTimersByTime(6 * 60 * 1000);

    // All metrics expired -> should return 0s
    const metrics = healthMetrics.getMetrics();
    expect(metrics.rpm).toBe(0);

    jest.useRealTimers();
  });

  it('4xx não conta como erro', () => {
    // Uma cópia nova do módulo, sem as requisições dos testes de cima.
    jest.isolateModules(() => {
      const { healthMetrics: novo } = require('../health.metrics');
      novo.recordRequest(10, 200);
      novo.recordRequest(10, 401);
      novo.recordRequest(10, 403);
      novo.recordRequest(10, 500);
      expect(novo.getMetrics().error_rate_percentage).toBe(25);
    });
  });
});
