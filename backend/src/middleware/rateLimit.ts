import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { redisClient } from '../config/redis';
import { logger } from '../shared/logger';
import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';

// Se for ambiente de testes, não aplica limites
const isTest = env.NODE_ENV === 'test';

// Pega a lista de IPs em whitelist (ex: "192.168.0.1,10.0.0.5")
const whitelist = env.WHITELIST_IPS 
  ? env.WHITELIST_IPS.split(',').map(ip => ip.trim())
  : ['127.0.0.1', '::1', 'localhost'];

// Função auxiliar para ignorar limites baseada no ambiente ou no IP
const skipHandler = (req: Request): boolean => {
  if (process.env.NODE_ENV === 'test' || isTest) return true;
  let clientIp = req.ip || req.socket?.remoteAddress || '';
  
  // Normaliza IPv4 mapeado como IPv6
  if (clientIp.startsWith('::ffff:')) {
    clientIp = clientIp.replace('::ffff:', '');
  }
  
  const isWhitelisted = whitelist.includes(clientIp) || clientIp === '127.0.0.1' || clientIp === '::1' || clientIp === 'localhost' || clientIp.startsWith('172.') || clientIp.startsWith('192.168.') || clientIp.startsWith('10.');
  return isWhitelisted;
};

// Wrapper para ignorar completamente o rate limit em testes de carga
const withTestBypass = (limiter: any) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (process.env.NODE_ENV === 'test' || env.NODE_ENV === 'test' || isTest) return next();
    return limiter(req, res, next);
  };
};

// Configuração do Store (usa Memória em test para evitar erros de conexão e heap do Jest)
const createStore = (prefix: string) => {
  if (isTest) return undefined; // undefined força o MemoryStore interno do express-rate-limit
  return new RedisStore({
    sendCommand: (...args: string[]) => redisClient.call(args[0], ...args.slice(1)) as any,
    prefix
  });
};

// Configuração padrão de erro
const createHandler = (windowMinutes: number) => {
  return (req: Request, res: Response, next: NextFunction, options: any) => {
    logger.warn(`Rate limit excedido: ${req.method} ${req.originalUrl} - IP: ${req.ip}`, {
      ip: req.ip,
      url: req.originalUrl
    });
    res.status(429).json({
      error: `Muitas tentativas. Aguarde ${windowMinutes} minutos.`
    });
  };
};

/**
 * Limiter Global da API
 * 100 requisições por 15 minutos por IP
 */
export const apiRateLimiter = withTestBypass(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(env.RATE_LIMIT_API_MAX || '100', 10),
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipHandler,
  handler: createHandler(15),
  store: createStore('rl:api:')
}));

/**
 * Limiter Login
 * 5 tentativas por 30 minutos por IP
 */
export const loginRateLimiter = withTestBypass(rateLimit({
  windowMs: 30 * 60 * 1000,
  max: parseInt(env.RATE_LIMIT_LOGIN_MAX || '20', 10),
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipHandler,
  handler: createHandler(30),
  store: createStore('rl:login:')
}));

/**
 * Limiter Refresh Token
 * 20 tentativas por minuto
 */
export const refreshRateLimiter = withTestBypass(rateLimit({
  windowMs: 1 * 60 * 1000,
  max: parseInt(env.RATE_LIMIT_REFRESH_MAX || '20', 10),
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipHandler,
  handler: createHandler(1),
  store: createStore('rl:refresh:')
}));

/**
 * Limiter de Parser (IA)
 * 30 tentativas por minuto
 */
export const parseRateLimiter = withTestBypass(rateLimit({
  windowMs: 1 * 60 * 1000,
  max: parseInt(env.RATE_LIMIT_PARSE_MAX || '30', 10),
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipHandler,
  handler: createHandler(1),
  store: createStore('rl:parse:')
}));
