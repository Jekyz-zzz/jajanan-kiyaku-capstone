import { ValidationError } from '../../shared/errors.js';
import { IngredientIdParamSchema, IngredientsQuerySchema } from './ingredients.schema.js';
import {
  createIngredient,
  deleteIngredient,
  getIngredientById,
  listIngredients,
  updateIngredient,
} from './ingredients.service.js';

export function createIngredientsControllers(repo) {
  return {
    async list(req, res, next) {
      try {
        const queryResult = IngredientsQuerySchema.safeParse(req.query);
        if (!queryResult.success) {
          const details = queryResult.error.issues
            .map((i) => `${i.path.join('.') || 'query'}: ${i.message}`)
            .join('; ');
          return next(new ValidationError(details));
        }

        const data = await listIngredients(queryResult.data, repo);
        return res.status(200).json({
          success: true,
          data,
        });
      } catch (err) {
        return next(err);
      }
    },

    async getById(req, res, next) {
      try {
        const paramResult = IngredientIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const ingredient = await getIngredientById(paramResult.data.id, repo);
        return res.status(200).json({
          success: true,
          data: ingredient,
        });
      } catch (err) {
        return next(err);
      }
    },

    async create(req, res, next) {
      try {
        const created = await createIngredient(req.body, repo);
        return res.status(201).json({
          success: true,
          data: created,
        });
      } catch (err) {
        return next(err);
      }
    },

    async update(req, res, next) {
      try {
        const paramResult = IngredientIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const updated = await updateIngredient(paramResult.data.id, req.body, repo);
        return res.status(200).json({
          success: true,
          data: updated,
        });
      } catch (err) {
        return next(err);
      }
    },

    async remove(req, res, next) {
      try {
        const paramResult = IngredientIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const result = await deleteIngredient(paramResult.data.id, repo);
        return res.status(200).json({
          success: true,
          data: result,
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
