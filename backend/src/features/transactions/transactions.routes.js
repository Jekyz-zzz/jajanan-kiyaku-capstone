import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { validateBody } from '../../shared/validate.js';
import { createCorrectionRequestsControllers } from '../correction-requests/correction-requests.controller.js';
import { CreateCorrectionRequestSchema } from '../correction-requests/correction-requests.schema.js';
import {
  createExpensesControllers,
  createTransactionsControllers,
} from './transactions.controller.js';
import {
  CompleteSaleSchema,
  CreateExpenseSchema,
  CreateSaleSchema,
  UpdateExpenseSchema,
  UpdateSaleSchema,
} from './transactions.schema.js';

export function createTransactionsRouter({ repo, correctionRepo, accessOpts, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const controllers = createTransactionsControllers(repo, accessOpts);
  const correctionControllers = createCorrectionRequestsControllers(correctionRepo, accessOpts);

  router.use(authenticate, requireRole('ADMIN_PUSAT', 'KASIR'));

  router.get('/', controllers.list);
  router.get('/:id', controllers.getById);
  router.post('/', validateBody(CreateSaleSchema), controllers.create);
  router.patch('/:id', validateBody(UpdateSaleSchema), controllers.update);
  router.post('/:id/complete', validateBody(CompleteSaleSchema), controllers.complete);
  router.post('/:id/cancel', controllers.cancel);
  router.post(
    '/:id/correction-requests',
    validateBody(CreateCorrectionRequestSchema),
    correctionControllers.submit
  );

  return router;
}

export function createExpensesRouter({ repo, accessOpts, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const controllers = createExpensesControllers(repo, accessOpts);

  router.use(authenticate, requireRole('ADMIN_PUSAT', 'KASIR'));

  router.get('/', controllers.list);
  router.get('/:id', controllers.getById);
  router.post('/', validateBody(CreateExpenseSchema), controllers.create);
  router.patch('/:id', validateBody(UpdateExpenseSchema), controllers.update);
  router.post('/:id/complete', controllers.complete);
  router.post('/:id/cancel', controllers.cancel);

  return router;
}
