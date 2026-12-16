import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { validateBody } from '../../shared/validate.js';
import { createIngredientsControllers } from './ingredients.controller.js';
import { CreateIngredientSchema, UpdateIngredientSchema } from './ingredients.schema.js';

/**
 * Create router for /api/v1/ingredients endpoints (ADMIN_PUSAT only).
 * @param {{ repo?: object, jwtSecret?: string }} [options]
 */
export function createIngredientsRouter({ repo, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const controllers = createIngredientsControllers(repo);

  router.use(authenticate, requireRole('ADMIN_PUSAT'));
  router.get('/', controllers.list);
  router.get('/:id', controllers.getById);
  router.post('/', validateBody(CreateIngredientSchema), controllers.create);
  router.patch('/:id', validateBody(UpdateIngredientSchema), controllers.update);
  router.delete('/:id', controllers.remove);

  return router;
}
