import winston from 'winston';
import { env } from '../config/env';
import { asyncContext } from './asyncContext';

export const addContextInfo = winston.format((info) => {
  const context = asyncContext.getStore();
  if (context) {
    info.requestId = context.requestId;
    if (context.userId) {
      info.userId = context.userId;
    }
  }
  return info;
});

const logFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  addContextInfo(),
  winston.format.json()
);

export const logger = winston.createLogger({
  level: env.LOG_LEVEL || (env.NODE_ENV === 'production' ? 'info' : 'debug'),
  format: logFormat,
  transports: [
    new winston.transports.Console(),
  ],
});
