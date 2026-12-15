import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { validateBody } from '../../shared/validate.js';
import { createCashSessionsControllers } from './cash-sessions.controller.js';
import { CloseCashSessionSchema, OpenCashSessionSchema } from './cash-sessions.schema.js';

export function createCashSessionsRouter({ repo, accessOpts, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const controllers = createCashSessionsControllers(repo, accessOpts);

  router.use(authenticate, requireRole('ADMIN_PUSAT', 'KASIR'));

  router.get('/', controllers.list);
  router.get('/current', controllers.current);
  router.get('/:id', controllers.getById);
  router.post('/', validateBody(OpenCashSessionSchema), controllers.open);
  router.post('/:id/close', validateBody(CloseCashSessionSchema), controllers.close);

  return router;
}
