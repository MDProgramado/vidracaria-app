import { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { asyncContext } from '../shared/asyncContext';
import { logger } from '../shared/logger';

export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  const requestId = crypto.randomUUID();
  
  // O objeto context pode ser mutado posteriormente para adicionar o userId
  const contextData = { requestId, userId: undefined };

  asyncContext.run(contextData, () => {
    // Inject the request ID into the response headers
    res.setHeader('X-Request-ID', requestId);

    const start = Date.now();

    res.on('finish', () => {
      const responseTime = Date.now() - start;
      const { method, url, ip } = req;
      const { statusCode } = res;
      
      const logData = {
        method,
        url,
        status: statusCode,
        responseTime,
        ip,
        module: 'http'
      };

      if (statusCode >= 500) {
        logger.error('Request failed with 5xx status', logData);
      } else if (statusCode >= 400) {
        logger.warn('Request failed with 4xx status', logData);
      } else {
        logger.info('Request completed', logData);
      }
    });

    next();
  });
};
