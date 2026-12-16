import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { validateBody } from '../../shared/validate.js';
import { createUsersControllers } from './users.controller.js';
import {
  CreateUserSchema,
  OutletAssignmentInputSchema,
  UpdateOutletAdminSchema,
  UpdateUserStatusSchema,
} from './users.schema.js';

/**
 * Create router for /api/v1/users endpoints (ADMIN_PUSAT only).
 * @param {{ repo?: object, jwtSecret?: string }} [options]
 */
export function createUsersRouter({ repo, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const controllers = createUsersControllers(repo);

  router.use(authenticate, requireRole('ADMIN_PUSAT'));

  router.get('/', controllers.list);
  router.get('/:id', controllers.getById);
  router.post('/', validateBody(CreateUserSchema), controllers.create);
  router.patch('/:id/status', validateBody(UpdateUserStatusSchema), controllers.updateStatus);
  router.post('/:id/outlets', validateBody(OutletAssignmentInputSchema), controllers.assignOutlet);
  router.patch(
    '/:id/outlets/:outletId',
    validateBody(UpdateOutletAdminSchema),
    controllers.updateOutletAdmin
  );
  router.delete('/:id/outlets/:outletId', controllers.removeOutlet);

  return router;
}
