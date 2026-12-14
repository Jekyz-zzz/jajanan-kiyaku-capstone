import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { createReferencesControllers } from './references.controller.js';

/**
 * Create read-only router for /api/v1/references endpoints.
 * @param {{ repo?: object, jwtSecret?: string }} [options]
 */
export function createReferencesRouter({ repo, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const controllers = createReferencesControllers(repo);

  router.use(authenticate, requireRole('ADMIN_PUSAT', 'KASIR'));

  router.get('/categories', controllers.listCategories);
  router.get('/sales-channels', controllers.listSalesChannels);
  router.get('/payment-methods', controllers.listPaymentMethods);
  router.get('/expense-categories', controllers.listExpenseCategories);

  return router;
}
