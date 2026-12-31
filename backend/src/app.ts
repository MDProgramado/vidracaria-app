import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './modules/auth/auth.routes';
import clientRoutes from './modules/clients/clients.routes';
import configRoutes from './modules/config/config.routes';
import budgetRoutes from './modules/budgets/budgets.routes';
import budgetImagesRoutes from './modules/budgetImages/budgetImages.routes';
import visitsRoutes from './modules/visits/visits.routes';
import ordersRoutes from './modules/orders/orders.routes';
import teamRoutes from './modules/team/team.routes';
import scheduleRoutes from './modules/schedule/schedule.routes';
import installsRoutes from './modules/installs/installs.routes';
import financeRoutes from './modules/finance/finance.routes';
import maintenanceRoutes from './modules/maintenance/backup.routes';
import plataformaRoutes from './modules/plataforma/plataforma.routes';
import healthRoutes from './modules/health/health.routes';
import auditRoutes from './modules/audit/audit.routes';
import gdprRoutes from './modules/gdpr/gdpr.routes';
import usersRoutes from './modules/users/users.routes';
import dashboardRoutes from './modules/dashboard/dashboard.routes';
import notificationsRoutes from './modules/notifications/notifications.routes';
import fiscalRoutes from './modules/fiscal/fiscal.routes';
import aiRoutes from './modules/ai/ai.routes';
import arquivosRoutes from './modules/arquivos/arquivos.routes';
import { healthMetrics } from './modules/health/health.metrics';
import { requestLogger } from './middleware/requestLogger';
import { apiRateLimiter } from './middleware/rateLimit';
import { parseTrustProxy } from './shared/clientIp';

const app = express();

// IP real do cliente atrás do nginx e do Docker (auditoria e rate limit).
app.set('trust proxy', parseTrustProxy(env.TRUST_PROXY));

// Middleware pipeline
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"], // unsafe-inline often needed for react/tailwind
      imgSrc: ["'self'", "data:", "blob:", "https://*.s3.amazonaws.com", env.STORAGE_ENDPOINT || "http://localhost:9000"],
      connectSrc: ["'self'", "https://api.whatsapp.com", "https://wa.me"],
      frameSrc: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: true,
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));
// Permissões de features
app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self)');
  next();
});
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);

    if (env.NODE_ENV === 'production') {
      if (origin === env.FRONTEND_URL) {
        return callback(null, true);
      }
    } else if (origin.startsWith('http://localhost:')) {
      return callback(null, true);
    }

    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
// Os arquivos não são mais servidos por express.static: só por /api/arquivos,
// com login e só para a empresa dona (etapa 4).
app.use(express.json());
app.use(cookieParser());
app.use(requestLogger);

// Global Metrics Middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    healthMetrics.recordRequest(duration, res.statusCode);
  });
  next();
});

// Health Routes
app.use('/health', healthRoutes);

// General Rate Limiter for all /api routes
app.use('/api', apiRateLimiter);

import { clientsController } from './modules/clients/clients.controller';
import { budgetController } from './modules/budgets/budgets.controller';
import { authenticate, authorize } from './middleware/auth';
import { auditMiddleware } from './middleware/audit';

// Direct attachment routes for cross-module access
app.delete('/api/attachments/:attachmentId', authenticate, authorize(['ADMIN', 'GERENTE', 'VENDEDOR']), clientsController.deleteAttachment);

// Revisão de preços sugeridos pela IA: ajuste manual de um item de orçamento.
app.put('/api/budget-items/:id', authenticate, authorize(['ADMIN', 'GERENTE', 'VENDEDOR']), auditMiddleware('budget_items', 'budget_items'), budgetController.updateItem);

// Routes
// Painel da plataforma: antes do `app.use('/api', budgetImagesRoutes)`, que
// pede o login de empresa para qualquer caminho em /api.
app.use('/api/plataforma', plataformaRoutes);
app.use('/api/arquivos', arquivosRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/gdpr', gdprRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/config', configRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api', budgetImagesRoutes);
app.use('/api/visits', visitsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/schedule', scheduleRoutes);
app.use('/api/installs', installsRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/fiscal', fiscalRoutes);
app.use('/api/ai', aiRoutes);

// Global error handler
app.use(errorHandler);

export default app;
