import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { validateBody } from '../../shared/validate.js';
import { createOutletsControllers } from './outlets.controller.js';
import {
  CreateOutletSchema,
  UpdateOutletSchema,
  UpdateOutletStatusSchema,
} from './outlets.schema.js';

/**
 * Create router for /api/v1/outlets endpoints.
 * Read endpoints allow ADMIN_PUSAT and KASIR (scoped). Write endpoints are ADMIN_PUSAT only.
 * @param {{ repo?: object, jwtSecret?: string }} [options]
 */
export function createOutletsRouter({ repo, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const adminOnly = requireRole('ADMIN_PUSAT');
  const controllers = createOutletsControllers(repo);

  router.use(authenticate, requireRole('ADMIN_PUSAT', 'KASIR'));
  router.get('/', controllers.list);
  router.get('/:id', controllers.getById);
  router.post('/', adminOnly, validateBody(CreateOutletSchema), controllers.create);
  router.patch('/:id', adminOnly, validateBody(UpdateOutletSchema), controllers.update);
  router.patch('/:id/status', adminOnly, validateBody(UpdateOutletStatusSchema), controllers.updateStatus);
  router.delete('/:id', adminOnly, controllers.remove);

  return router;
}
