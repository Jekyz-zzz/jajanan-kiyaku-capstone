import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { validateBody } from '../../shared/validate.js';
import { createRecipesControllers } from './recipes.controller.js';
import {
  SaveActiveRecipeSchema,
  SyncCustomComponentsSchema,
  UpdateRecipeOverheadSchema,
} from './recipes.schema.js';

/**
 * Create router for /api/v1/products/:id/{recipes,custom-components,hpp} endpoints.
 * Middleware is attached per-route so sibling routers on /api/v1/products are never intercepted.
 * @param {{ repo?: object, jwtSecret?: string }} [options]
 */
export function createRecipesRouter({ repo, jwtSecret } = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ jwtSecret });
  const adminOnly = requireRole('ADMIN_PUSAT');
  const controllers = createRecipesControllers(repo);

  router.get('/:id/recipes', authenticate, adminOnly, controllers.listRecipes);
  router.put(
    '/:id/recipes/active',
    authenticate,
    adminOnly,
    validateBody(SaveActiveRecipeSchema),
    controllers.saveActiveRecipe
  );
  router.get('/:id/recipes/:recipeId', authenticate, adminOnly, controllers.getRecipeDetail);
  router.patch(
    '/:id/recipes/:recipeId',
    authenticate,
    adminOnly,
    validateBody(UpdateRecipeOverheadSchema),
    controllers.updateRecipeOverhead
  );
  router.get('/:id/custom-components', authenticate, adminOnly, controllers.listCustomComponents);
  router.put(
    '/:id/custom-components',
    authenticate,
    adminOnly,
    validateBody(SyncCustomComponentsSchema),
    controllers.syncCustomComponents
  );
  router.get('/:id/hpp', authenticate, adminOnly, controllers.getHpp);

  return router;
}
