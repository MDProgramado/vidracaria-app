import { healthController } from '../health.controller';
import { HealthService } from '../health.service';
import { healthMetrics } from '../health.metrics';

jest.mock('../health.service');
jest.mock('../health.metrics');
jest.mock('../../../../package.json', () => ({ version: '1.0.0' }), { virtual: true });

const mockHealthy = { status: 'ok', response_ms: 5, error: null };
const mockError = { status: 'error', response_ms: 0, error: 'Connection refused' };

describe('HealthController Unit Tests', () => {
  let req: any;
  let res: any;
  let next: jest.Mock;

  beforeEach(() => {
    req = {};
    res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    next = jest.fn();
    jest.clearAllMocks();
  });

  // getHealth - all ok
  it('returns status=ok when all services are healthy', async () => {
    (HealthService.checkDatabase as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkRedis as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkStorage as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkBackup as jest.Mock).mockReturnValue({ status: 'ok', last_run: new Date().toISOString() });
    (HealthService.checkCache as jest.Mock).mockReturnValue({ status: 'ok', metrics: {} });

    await healthController.getHealth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'ok' }));
  });

  // getHealth - degraded (non-db service error)
  it('returns status=degraded when a non-critical service has error', async () => {
    (HealthService.checkDatabase as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkRedis as jest.Mock).mockResolvedValue(mockError);
    (HealthService.checkStorage as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkBackup as jest.Mock).mockReturnValue({ status: 'ok', last_run: null });
    (HealthService.checkCache as jest.Mock).mockReturnValue({ status: 'ok', metrics: {} });

    await healthController.getHealth(req, res, next);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'degraded' }));
  });

  // getHealth - down (db error)
  it('returns status=down when database is in error', async () => {
    (HealthService.checkDatabase as jest.Mock).mockResolvedValue(mockError);
    (HealthService.checkRedis as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkStorage as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkBackup as jest.Mock).mockReturnValue({ status: 'ok', last_run: null });
    (HealthService.checkCache as jest.Mock).mockReturnValue({ status: 'ok', metrics: {} });

    await healthController.getHealth(req, res, next);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'down' }));
  });

  // getHealth - exception
  it('calls next(error) when getHealth throws', async () => {
    (HealthService.checkDatabase as jest.Mock).mockRejectedValue(new Error('Unexpected failure'));

    await healthController.getHealth(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });

  // getDetailedHealth - ok
  it('getDetailedHealth returns status=ok with full details', async () => {
    (HealthService.checkDatabase as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkRedis as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkStorage as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkBackup as jest.Mock).mockReturnValue({ status: 'ok', last_run: null });
    (HealthService.checkCache as jest.Mock).mockReturnValue({ status: 'ok', metrics: {} });

    await healthController.getDetailedHealth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'ok' }));
  });

  // getDetailedHealth - degraded
  it('getDetailedHealth returns status=degraded when non-db service has error', async () => {
    (HealthService.checkDatabase as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkRedis as jest.Mock).mockResolvedValue(mockError);
    (HealthService.checkStorage as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkBackup as jest.Mock).mockReturnValue({ status: 'error', last_run: null });
    (HealthService.checkCache as jest.Mock).mockReturnValue({ status: 'ok', metrics: {} });

    await healthController.getDetailedHealth(req, res, next);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'degraded' }));
  });

  // getDetailedHealth - down
  it('getDetailedHealth returns status=down when db has error', async () => {
    (HealthService.checkDatabase as jest.Mock).mockResolvedValue(mockError);
    (HealthService.checkRedis as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkStorage as jest.Mock).mockResolvedValue(mockHealthy);
    (HealthService.checkBackup as jest.Mock).mockReturnValue({ status: 'ok', last_run: null });
    (HealthService.checkCache as jest.Mock).mockReturnValue({ status: 'ok', metrics: {} });

    await healthController.getDetailedHealth(req, res, next);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'down' }));
  });

  // getDetailedHealth - exception
  it('calls next(error) when getDetailedHealth throws', async () => {
    (HealthService.checkDatabase as jest.Mock).mockRejectedValue(new Error('DB crash'));

    await healthController.getDetailedHealth(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });

  // getMetrics
  it('getMetrics returns health metrics', () => {
    (healthMetrics.getMetrics as jest.Mock).mockReturnValue({ rps: 10, p99: 50 });

    healthController.getMetrics(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ rps: 10, p99: 50 });
  });
});
