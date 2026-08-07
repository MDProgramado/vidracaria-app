import { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { cache } from '../shared/cache';

/**
 * Middleware para cachear rotas GET.
 * @param keyPattern prefixo da chave (ex: config:glass_prices)
 * @param ttlSeconds tempo de vida em segundos
 */
export const cacheRoute = (keyPattern: string, ttlSeconds: number) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET') {
      return next();
    }

    // Se houver querystring, pode variar a chave
    const key = `${keyPattern}:${req.originalUrl}`;

    try {
      const cachedData = await cache.get<any>(key);

      if (cachedData) {
        const payloadStr = JSON.stringify(cachedData);
        const etag = crypto.createHash('md5').update(payloadStr).digest('hex');

        res.setHeader('ETag', etag);

        if (req.headers['if-none-match'] === etag) {
          return res.status(304).end();
        }

        return res.json(cachedData);
      }

      // Intercepta res.json para salvar no cache
      const originalJson = res.json;
      res.json = function (body) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          const payloadStr = JSON.stringify(body);
          const etag = crypto.createHash('md5').update(payloadStr).digest('hex');
          res.setHeader('ETag', etag);

          // Salva assíncronamente
          cache.set(key, body, ttlSeconds).catch(() => {});
        }
        return originalJson.call(this, body);
      };

      next();
    } catch (err) {
      next();
    }
  };
};

/**
 * Middleware para invalidar cache em rotas mutáveis (POST, PUT, DELETE).
 * @param keyPattern prefixo da chave (ex: config:glass_prices)
 */
export const invalidateRoute = (keyPattern: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'GET') {
      return next();
    }

    // Intercepta res.json para invalidar após sucesso
    const originalJson = res.json;
    res.json = function (body) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        // Invalida de forma assíncrona o padrão correspondente
        cache.invalidate(`${keyPattern}:*`).catch(() => {});
      }
      return originalJson.call(this, body);
    };

    // Para o caso de DELETE que usa res.send() ou res.status(204).end()
    const originalSend = res.send;
    res.send = function (body) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        cache.invalidate(`${keyPattern}:*`).catch(() => {});
      }
      return originalSend.call(this, body);
    };

    next();
  };
};
