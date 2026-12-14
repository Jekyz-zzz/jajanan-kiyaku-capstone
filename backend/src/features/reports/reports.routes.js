import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { createReportsControllers } from './reports.controller.js';

export function createReportsRouter({ repo, accessOpts, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const controllers = createReportsControllers(repo, accessOpts);

  router.use(authenticate);

  router.get('/dashboard', requireRole('ADMIN_PUSAT', 'KASIR'), controllers.dashboard);
  router.get('/sales', requireRole('ADMIN_PUSAT', 'KASIR'), controllers.sales);
  router.get('/expenses', requireRole('ADMIN_PUSAT', 'KASIR'), controllers.expenses);
  router.get('/daily', requireRole('ADMIN_PUSAT', 'KASIR'), controllers.daily);

  router.get('/financial', requireRole('ADMIN_PUSAT'), controllers.financial);
  router.get('/hpp-margin', requireRole('ADMIN_PUSAT'), controllers.hppMargin);

  return router;
}
