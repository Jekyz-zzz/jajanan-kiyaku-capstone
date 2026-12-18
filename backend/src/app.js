import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import routes from './routes/routes.js';
import { createAccountsRouter } from './features/accounts/accounts.routes.js';
import { createAiRouter } from './features/ai/ai.routes.js';
import { createAnalyticsGatewayRouter } from './features/analytics/analytics.gateway.js';
import { createAnalyticsRouter } from './features/analytics/analytics.routes.js';
import { createAuthRouter } from './features/auth/auth.routes.js';
import { createCashSessionsRouter } from './features/cash-sessions/cash-sessions.routes.js';
import { createCorrectionRequestsRouter } from './features/correction-requests/correction-requests.routes.js';
import { createIngredientsRouter } from './features/ingredients/ingredients.routes.js';
import { createNotesRouter } from './features/notes/notes.routes.js';
import { createOrderReaderRouter } from './features/order-reader/order-reader.routes.js';
import { createOutletsRouter } from './features/outlets/outlets.routes.js';
import { createProductCatalogRouter } from './features/products/products.routes.js';
import { createRecipesRouter } from './features/recipes/recipes.routes.js';
import { createReferencesRouter } from './features/references/references.routes.js';
import { createReportsRouter } from './features/reports/reports.routes.js';
import {
  createExpensesRouter,
  createTransactionsRouter,
} from './features/transactions/transactions.routes.js';
import { createUsersRouter } from './features/users/users.routes.js';
import { checkDbConnection } from './shared/db.js';
import { env, parseCorsOrigins } from './shared/env.js';
import { AppError } from './shared/errors.js';
import { logger } from './shared/logger.js';

function createRateLimiter({ windowMs, maxRequests }) {
  const hits = new Map();
  return (req, res, next) => {
    if (env.NODE_ENV === 'test') return next();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > maxRequests) {
      return res.status(429).json({
        success: false,
        error: {
          code: 'ERR_RATE_001',
          message: 'Too many requests, please try again later',
        },
      });
    }
    return next();
  };
}

/**
 * Create and configure the Express application without binding a port.
 */
export function createApp({
  checkDb = checkDbConnection,
  authDeps = {},
  accountsDeps = {},
  outletsDeps = {},
  ingredientsDeps = {},
  productsCatalogDeps = {},
  recipesDeps = {},
  referencesDeps = {},
  cashSessionsDeps = {},
  notesDeps = {},
  transactionsDeps = {},
  correctionRequestsDeps = {},
  reportsDeps = {},
  analyticsDeps = {},
  analyticsGatewayDeps = {},
  aiDeps = {},
  orderReaderDeps = {},
  usersDeps = {},
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    next();
  });

  const allowedOrigins = new Set(parseCorsOrigins(env.CORS_ORIGINS));

  app.use(
    cors({
      origin(requestOrigin, callback) {
        if (!requestOrigin || allowedOrigins.has(requestOrigin)) {
          return callback(null, true);
        }
        return callback(new AppError(403, 'ERR_CORS_001', 'Origin is not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));

  app.use((req, res, next) => {
    const reqId = req.headers['x-request-id'] || crypto.randomUUID();
    const start = process.hrtime.bigint();
    req.reqId = reqId;
    res.setHeader('x-request-id', reqId);

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
      logger.info({
        reqId,
        userId: req.user?.id ?? null,
        action: `${req.method} ${req.originalUrl}`,
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
      });
    });

    next();
  });

  app.get('/healthz', (_req, res) => {
    res.status(200).json({
      success: true,
      data: { status: 'ok' },
    });
  });

  app.get('/readyz', async (_req, res) => {
    try {
      await checkDb();
      res.status(200).json({
        success: true,
        data: { status: 'ready', database: 'connected' },
      });
    } catch (error) {
      logger.error({ err: error }, 'Readiness probe failed');
      res.status(503).json({
        success: false,
        error: {
          code: 'ERR_SYS_001',
          message: 'Database is not ready',
        },
      });
    }
  });

  const authLoginLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 20 });
  const aiAskLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 15 });
  const orderReaderLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30 });

  app.use('/api/v1/auth/login', authLoginLimiter);
  app.use('/api/v1/auth', createAuthRouter(authDeps));
  app.use('/api/v1/users', createUsersRouter({ jwtSecret: authDeps.jwtSecret, ...usersDeps }));
  app.use('/api/v1/references', createReferencesRouter({ jwtSecret: authDeps.jwtSecret, ...referencesDeps }));
  app.use('/api/v1/accounts', createAccountsRouter({ jwtSecret: authDeps.jwtSecret, ...accountsDeps }));
  app.use('/api/v1/outlets', createOutletsRouter({ jwtSecret: authDeps.jwtSecret, ...outletsDeps }));
  app.use('/api/v1/ingredients', createIngredientsRouter({ jwtSecret: authDeps.jwtSecret, ...ingredientsDeps }));
  app.use('/api/v1/cash-sessions', createCashSessionsRouter({ jwtSecret: authDeps.jwtSecret, ...cashSessionsDeps }));
  app.use('/api/v1/notes', createNotesRouter({ jwtSecret: authDeps.jwtSecret, ...notesDeps }));
  app.use('/api/v1/expenses', createExpensesRouter({ jwtSecret: authDeps.jwtSecret, ...transactionsDeps }));
  app.use(
    '/api/v1/transactions',
    createTransactionsRouter({
      jwtSecret: authDeps.jwtSecret,
      correctionRepo: correctionRequestsDeps.repo,
      ...transactionsDeps,
    })
  );
  app.use(
    '/api/v1/correction-requests',
    createCorrectionRequestsRouter({ jwtSecret: authDeps.jwtSecret, ...correctionRequestsDeps })
  );
  app.use('/api/v1/reports', createReportsRouter({ jwtSecret: authDeps.jwtSecret, ...reportsDeps }));
  app.use(
    '/api/v1/analytics',
    createAnalyticsRouter({
      jwtSecret: authDeps.jwtSecret,
      sessionStore: authDeps.analyticsSessionStore,
      findUserAuthStatusById: authDeps.findUserAuthStatusById,
      ...analyticsDeps,
    })
  );
  app.use(
    '/analytics',
    createAnalyticsGatewayRouter({
      sessionStore: authDeps.analyticsSessionStore,
      findUserAuthStatusById: authDeps.findUserAuthStatusById,
      ...analyticsGatewayDeps,
    })
  );
  app.use('/api/v1/products', createProductCatalogRouter({ jwtSecret: authDeps.jwtSecret, ...productsCatalogDeps }));
  app.use('/api/v1/products', createRecipesRouter({ jwtSecret: authDeps.jwtSecret, ...recipesDeps }));
  app.use('/api/v1/pesanan/baca', orderReaderLimiter);
  app.use('/api/v1/pesanan', createOrderReaderRouter({ jwtSecret: authDeps.jwtSecret, ...orderReaderDeps }));
  app.use('/api/v1/ai/ask', aiAskLimiter);
  app.use('/api/v1/ai', createAiRouter({ jwtSecret: authDeps.jwtSecret, reportsRepo: reportsDeps.repo, ...aiDeps }));

  app.use('/', routes);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'ERR_NOT_FOUND_001',
        message: 'Route not found',
      },
    });
  });

  app.use((err, req, res, _next) => {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({
        success: false,
        error: { code: err.code, message: err.message },
      });
    }

    logger.error({ reqId: req.reqId, err }, 'Unhandled application error');
    const status = err.statusCode || 500;
    const code = err.code || 'ERR_SYS_001';
    const message = status >= 500 ? 'Internal server error' : err.message;

    return res.status(status).json({
      success: false,
      error: { code, message },
    });
  });

  return app;
}
