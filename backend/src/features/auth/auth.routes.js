import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { validateBody } from '../../shared/validate.js';
import { createAuthControllers } from './auth.controller.js';
import { LoginSchema } from './auth.schema.js';

/**
 * Create router for /api/v1/auth endpoints.
 * @param {{
 *   findUserByEmail?: Function,
 *   findUserOutlets?: Function,
 *   findUserAuthStatusById?: Function,
 *   analyticsSessionStore?: import('./analytics-session.js').AnalyticsSessionStore,
 *   jwtSecret?: string,
 * }} [deps]
 */
export function createAuthRouter(deps = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret: deps.jwtSecret });
  const controllers = createAuthControllers(deps);

  router.post('/login', validateBody(LoginSchema), controllers.login);
  router.get('/me', authenticate, controllers.me);
  router.post(
    '/analytics-session',
    authenticate,
    requireRole('ADMIN_PUSAT'),
    controllers.createAnalyticsSession
  );
  router.post('/analytics-session/logout', controllers.revokeAnalyticsSession);

  return router;
}
