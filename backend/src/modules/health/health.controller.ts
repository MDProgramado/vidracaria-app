import { Request, Response, NextFunction } from 'express';
import { HealthService } from './health.service';
import { healthMetrics } from './health.metrics';
import packageJson from '../../../package.json';

export class HealthController {
  /**
   * GET /health
   * Rota pública para balanceadores de carga
   */
  public async getHealth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const [dbHealth, redisHealth, storageHealth] = await Promise.all([
        HealthService.checkDatabase(),
        HealthService.checkRedis(),
        HealthService.checkStorage(),
      ]);

      const backupHealth = HealthService.checkBackup();
      const cacheHealth = HealthService.checkCache();

      const checks = {
        database: dbHealth,
        redis: redisHealth,
        storage: storageHealth,
        last_backup: backupHealth,
        cache: cacheHealth,
      };

      const hasError = Object.values(checks).some(check => check.status === 'error');
      
      // Se houver falha, pode ser 'degraded' (se apenas algo não essencial falhar)
      // ou 'down' se o banco falhar. Assumiremos 'degraded' se houver falha e 'ok' caso tudo sucesso
      // para manter o servidor de pé no balanceador a menos que tudo esteja ruim.
      // Se o banco falhar, retornamos 503 Service Unavailable para balanceadores se desejado,
      // mas as regras dizem "se uma dependência falhar, health NÃO derruba o servidor".
      // Então retornamos 200 sempre com status 'degraded'
      
      let status = 'ok';
      if (dbHealth.status === 'error') {
        status = 'down'; // Banco é crítico
      } else if (hasError) {
        status = 'degraded';
      }

      // No endpoint público, podemos filtrar os erros sensíveis:
      const publicChecks = {
        database: { status: dbHealth.status, response_ms: dbHealth.response_ms },
        redis: { status: redisHealth.status, response_ms: redisHealth.response_ms },
        storage: { status: storageHealth.status, response_ms: storageHealth.response_ms },
        last_backup: { status: backupHealth.status, last_run: backupHealth.last_run },
        cache: { status: cacheHealth.status, metrics: cacheHealth.metrics },
      };

      res.status(200).json({
        status,
        timestamp: new Date().toISOString(),
        uptime_seconds: Math.floor(process.uptime()),
        checks: publicChecks,
        version: packageJson.version,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /health/detailed
   * Rota autenticada (Admin) com detalhes de erros
   */
  public async getDetailedHealth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const [dbHealth, redisHealth, storageHealth] = await Promise.all([
        HealthService.checkDatabase(),
        HealthService.checkRedis(),
        HealthService.checkStorage(),
      ]);

      const backupHealth = HealthService.checkBackup();
      const cacheHealth = HealthService.checkCache();

      const checks = {
        database: dbHealth,
        redis: redisHealth,
        storage: storageHealth,
        last_backup: backupHealth,
        cache: cacheHealth,
      };

      let status = 'ok';
      if (dbHealth.status === 'error') status = 'down';
      else if (Object.values(checks).some(c => c.status === 'error')) status = 'degraded';

      res.status(200).json({
        status,
        timestamp: new Date().toISOString(),
        uptime_seconds: Math.floor(process.uptime()),
        checks, // Retorna com o campo 'error' para admins
        version: packageJson.version,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /health/metrics
   * Rota autenticada (Admin) para métricas dos últimos 5 minutos
   */
  public getMetrics(req: Request, res: Response): void {
    const metrics = healthMetrics.getMetrics();
    res.status(200).json(metrics);
  }
}

export const healthController = new HealthController();
