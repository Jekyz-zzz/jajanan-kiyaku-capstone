import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { validateBody } from '../../shared/validate.js';
import { createCorrectionRequestsControllers } from './correction-requests.controller.js';
import {
  ApproveCorrectionRequestSchema,
  RejectCorrectionRequestSchema,
} from './correction-requests.schema.js';

export function createCorrectionRequestsRouter({ repo, accessOpts, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const controllers = createCorrectionRequestsControllers(repo, accessOpts);

  router.use(authenticate);

  router.get('/', requireRole('ADMIN_PUSAT', 'KASIR'), controllers.list);
  router.get('/:id', requireRole('ADMIN_PUSAT', 'KASIR'), controllers.getById);
  router.post(
    '/:id/approve',
    requireRole('ADMIN_PUSAT'),
    validateBody(ApproveCorrectionRequestSchema),
    controllers.approve
  );
  router.post(
    '/:id/reject',
    requireRole('ADMIN_PUSAT'),
    validateBody(RejectCorrectionRequestSchema),
    controllers.reject
  );

  return router;
}
