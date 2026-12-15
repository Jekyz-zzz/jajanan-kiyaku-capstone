import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { validateBody } from '../../shared/validate.js';
import { createOrderReaderControllers } from './order-reader.controller.js';
import { BacaPesananSchema, SimpanHasilFinalSchema } from './order-reader.schema.js';

export function createOrderReaderRouter({ repo, aiDeps, accessOpts, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const controllers = createOrderReaderControllers(repo, aiDeps, accessOpts);

  router.use(authenticate, requireRole('ADMIN_PUSAT', 'KASIR'));

  router.post('/baca', validateBody(BacaPesananSchema), controllers.baca);
  router.patch('/baca/:logId', validateBody(SimpanHasilFinalSchema), controllers.simpanFinal);

  return router;
}
