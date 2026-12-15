import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { createAccountsControllers } from './accounts.controller.js';

/**
 * Create read-only router for /api/v1/accounts endpoints.
 * Restricted to ADMIN_PUSAT until KASIR account access rules are defined in DB.
 * @param {{ repo?: object, jwtSecret?: string }} [options]
 */
export function createAccountsRouter({ repo, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const controllers = createAccountsControllers(repo);

  router.use(authenticate, requireRole('ADMIN_PUSAT'));
  router.get('/balances', controllers.balances);
  router.get('/:id/mutations', controllers.mutations);

  return router;
}
