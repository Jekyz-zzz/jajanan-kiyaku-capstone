import { ValidationError } from '../../shared/errors.js';
import { ProductIdParamSchema, ProductsQuerySchema } from './products.schema.js';
import {
  createProduct,
  deleteProduct,
  getProductById,
  getProductPrices,
  listProducts,
  updateProduct,
  updateProductStatus,
  upsertProductPrices,
} from './products.service.js';

export function createProductCatalogControllers(repo) {
  return {
    async list(req, res, next) {
      try {
        const queryResult = ProductsQuerySchema.safeParse(req.query);
        if (!queryResult.success) {
          const details = queryResult.error.issues
            .map((i) => `${i.path.join('.') || 'query'}: ${i.message}`)
            .join('; ');
          return next(new ValidationError(details));
        }

        const data = await listProducts(req.user, queryResult.data, repo);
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
        const paramResult = ProductIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const product = await getProductById(paramResult.data.id, req.user, repo);
        return res.status(200).json({
          success: true,
          data: product,
        });
      } catch (err) {
        return next(err);
      }
    },

    async prices(req, res, next) {
      try {
        const paramResult = ProductIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const data = await getProductPrices(paramResult.data.id, req.user, repo);
        return res.status(200).json({
          success: true,
          data,
        });
      } catch (err) {
        return next(err);
      }
    },

    async create(req, res, next) {
      try {
        const created = await createProduct(req.body, repo);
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
        const paramResult = ProductIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const updated = await updateProduct(paramResult.data.id, req.body, repo);
        return res.status(200).json({
          success: true,
          data: updated,
        });
      } catch (err) {
        return next(err);
      }
    },

    async updateStatus(req, res, next) {
      try {
        const paramResult = ProductIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const updated = await updateProductStatus(paramResult.data.id, req.body.isActive, repo);
        return res.status(200).json({
          success: true,
          data: updated,
        });
      } catch (err) {
        return next(err);
      }
    },

    async upsertPrices(req, res, next) {
      try {
        const paramResult = ProductIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const data = await upsertProductPrices(paramResult.data.id, req.body.prices, repo);
        return res.status(200).json({
          success: true,
          data,
        });
      } catch (err) {
        return next(err);
      }
    },

    async remove(req, res, next) {
      try {
        const paramResult = ProductIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const result = await deleteProduct(paramResult.data.id, repo);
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
