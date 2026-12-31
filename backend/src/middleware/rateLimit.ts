import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { redisClient } from '../config/redis';
import { logger } from '../shared/logger';
import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { isLocalOrPrivateIp } from '../shared/clientIp';

// Se for ambiente de testes, não aplica limites
const isTest = env.NODE_ENV === 'test';

// Pega a lista de IPs em whitelist (ex: "192.168.0.1,10.0.0.5")
const whitelist = env.WHITELIST_IPS 
  ? env.WHITELIST_IPS.split(',').map(ip => ip.trim())
  : ['127.0.0.1', '::1', 'localhost'];

// Função auxiliar para ignorar limites baseada no ambiente ou no IP
const skipHandler = (req: Request): boolean => {
  if (process.env.NODE_ENV === 'test' || isTest) return true;
  const rawIp = req.ip || req.socket?.remoteAddress || '';
  const clientIp = rawIp.startsWith('::ffff:') ? rawIp.slice(7) : rawIp;

  // Pedidos internos (healthcheck, rede do Docker) não contam.
  // Depende do 'trust proxy' em app.ts: sem ele, todo pedido vindo do
  // nginx parece interno e o limite nunca vale.
  return whitelist.includes(clientIp) || isLocalOrPrivateIp(clientIp);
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
 * 1000 requisições por 15 minutos por IP. O sino consulta a cada 15 s
 * (60 por aba) e várias pessoas da loja podem usar o mesmo IP.
 */
export const apiRateLimiter = withTestBypass(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(env.RATE_LIMIT_API_MAX || '1000', 10),
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipHandler,
  handler: createHandler(15),
  store: createStore('rl:api:')
}));

/**
 * Limiter Login
 * 5 tentativas erradas por 30 minutos por IP (login certo não conta)
 */
export const loginRateLimiter = withTestBypass(rateLimit({
  windowMs: 30 * 60 * 1000,
  max: parseInt(env.RATE_LIMIT_LOGIN_MAX || '20', 10),
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipHandler,
  handler: createHandler(30),
  store: createStore('rl:login:')
}));

/**
 * Limiter do login da plataforma (etapa 5)
 * 10 tentativas erradas por 30 minutos por IP (login certo não conta)
 */
export const loginPlataformaRateLimiter = withTestBypass(rateLimit({
  windowMs: 30 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipHandler,
  handler: createHandler(30),
  store: createStore('rl:plataforma:')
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

/**
 * Limite do pedido público de LGPD (etapa 4): 5 pedidos por IP a cada 60
 * minutos. O formulário não tem login, então é o que segura o abuso.
 * `pular` troca a regra de quem não conta; o padrão é a mesma dos outros.
 */
export function criarLimiteDoPedidoLgpd(opcoes: { pular?: (req: Request) => boolean } = {}) {
  return rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    skip: opcoes.pular ?? skipHandler,
    handler: createHandler(60),
    store: createStore('rl:lgpd:'),
  });
}

export const pedidoLgpdRateLimiter = withTestBypass(criarLimiteDoPedidoLgpd());
