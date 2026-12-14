import { ValidationError } from '../../shared/errors.js';
import {
  CustomComponentsQuerySchema,
  ProductHppQuerySchema,
  ProductIdParamSchema,
  ProductRecipeParamsSchema,
} from './recipes.schema.js';
import {
  getProductBaseHpp,
  getProductRecipeDetail,
  listProductCustomComponents,
  listProductRecipes,
  saveProductActiveRecipe,
  syncProductCustomComponents,
  updateProductRecipeOverhead,
} from './recipes.service.js';

export function createRecipesControllers(repo) {
  return {
    async listRecipes(req, res, next) {
      try {
        const paramResult = ProductIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          return next(new ValidationError(paramResult.error.issues.map((i) => i.message).join('; ')));
        }

        const data = await listProductRecipes(paramResult.data.id, repo);
        return res.status(200).json({ success: true, data });
      } catch (err) {
        return next(err);
      }
    },

    async getRecipeDetail(req, res, next) {
      try {
        const paramResult = ProductRecipeParamsSchema.safeParse(req.params);
        if (!paramResult.success) {
          return next(new ValidationError(paramResult.error.issues.map((i) => i.message).join('; ')));
        }

        const data = await getProductRecipeDetail(paramResult.data.id, paramResult.data.recipeId, repo);
        return res.status(200).json({ success: true, data });
      } catch (err) {
        return next(err);
      }
    },

    async listCustomComponents(req, res, next) {
      try {
        const paramResult = ProductIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          return next(new ValidationError(paramResult.error.issues.map((i) => i.message).join('; ')));
        }

        const queryResult = CustomComponentsQuerySchema.safeParse(req.query);
        if (!queryResult.success) {
          return next(
            new ValidationError(
              queryResult.error.issues.map((i) => `${i.path.join('.') || 'query'}: ${i.message}`).join('; ')
            )
          );
        }

        const data = await listProductCustomComponents(paramResult.data.id, queryResult.data, repo);
        return res.status(200).json({ success: true, data });
      } catch (err) {
        return next(err);
      }
    },

    async getHpp(req, res, next) {
      try {
        const paramResult = ProductIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          return next(new ValidationError(paramResult.error.issues.map((i) => i.message).join('; ')));
        }

        const queryResult = ProductHppQuerySchema.safeParse(req.query);
        if (!queryResult.success) {
          return next(
            new ValidationError(
              queryResult.error.issues.map((i) => `${i.path.join('.') || 'query'}: ${i.message}`).join('; ')
            )
          );
        }

        const data = await getProductBaseHpp(paramResult.data.id, queryResult.data.date, repo);
        return res.status(200).json({ success: true, data });
      } catch (err) {
        return next(err);
      }
    },

    async updateRecipeOverhead(req, res, next) {
      try {
        const paramResult = ProductRecipeParamsSchema.safeParse(req.params);
        if (!paramResult.success) {
          return next(new ValidationError(paramResult.error.issues.map((i) => i.message).join('; ')));
        }

        const data = await updateProductRecipeOverhead(
          paramResult.data.id,
          paramResult.data.recipeId,
          req.body,
          repo
        );
        return res.status(200).json({ success: true, data });
      } catch (err) {
        return next(err);
      }
    },

    async saveActiveRecipe(req, res, next) {
      try {
        const paramResult = ProductIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          return next(new ValidationError(paramResult.error.issues.map((i) => i.message).join('; ')));
        }

        const data = await saveProductActiveRecipe(paramResult.data.id, req.body, repo);
        return res.status(200).json({ success: true, data });
      } catch (err) {
        return next(err);
      }
    },

    async syncCustomComponents(req, res, next) {
      try {
        const paramResult = ProductIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          return next(new ValidationError(paramResult.error.issues.map((i) => i.message).join('; ')));
        }

        const data = await syncProductCustomComponents(
          paramResult.data.id,
          req.body.components,
          repo
        );
        return res.status(200).json({ success: true, data });
      } catch (err) {
        return next(err);
      }
    },
  };
}
