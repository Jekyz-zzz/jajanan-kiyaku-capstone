import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { validateBody } from '../../shared/validate.js';
import { createProductCatalogControllers } from './products.controller.js';
import {
  CreateProductSchema,
  UpdateProductSchema,
  UpdateProductStatusSchema,
  UpsertProductPricesSchema,
} from './products.schema.js';

/**
 * Create router for /api/v1/products (catalog & prices).
 * Read endpoints allow ADMIN_PUSAT and KASIR (scoped). Write endpoints are ADMIN_PUSAT only.
 * @param {{ repo?: object, jwtSecret?: string }} [options]
 */
export function createProductCatalogRouter({ repo, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const adminOnly = requireRole('ADMIN_PUSAT');
  const controllers = createProductCatalogControllers(repo);

  router.use(authenticate, requireRole('ADMIN_PUSAT', 'KASIR'));
  router.get('/', controllers.list);
  router.get('/:id', controllers.getById);
  router.get('/:id/prices', controllers.prices);
  router.post('/', adminOnly, validateBody(CreateProductSchema), controllers.create);
  router.patch('/:id', adminOnly, validateBody(UpdateProductSchema), controllers.update);
  router.patch('/:id/status', adminOnly, validateBody(UpdateProductStatusSchema), controllers.updateStatus);
  router.put('/:id/prices', adminOnly, validateBody(UpsertProductPricesSchema), controllers.upsertPrices);
  router.delete('/:id', adminOnly, controllers.remove);

  return router;
}
