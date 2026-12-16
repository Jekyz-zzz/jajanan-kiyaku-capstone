import { ValidationError } from '../../shared/errors.js';
import { OutletIdParamSchema, OutletsQuerySchema } from './outlets.schema.js';
import {
  createOutlet,
  deleteOutlet,
  getOutletById,
  listOutlets,
  updateOutlet,
  updateOutletStatus,
} from './outlets.service.js';

export function createOutletsControllers(repo) {
  return {
    async list(req, res, next) {
      try {
        const queryResult = OutletsQuerySchema.safeParse(req.query);
        if (!queryResult.success) {
          const details = queryResult.error.issues
            .map((i) => `${i.path.join('.') || 'query'}: ${i.message}`)
            .join('; ');
          return next(new ValidationError(details));
        }

        const outlets = await listOutlets(req.user, queryResult.data, repo);
        return res.status(200).json({
          success: true,
          data: outlets,
        });
      } catch (err) {
        return next(err);
      }
    },

    async getById(req, res, next) {
      try {
        const paramResult = OutletIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const outlet = await getOutletById(paramResult.data.id, req.user, repo);
        return res.status(200).json({
          success: true,
          data: outlet,
        });
      } catch (err) {
        return next(err);
      }
    },

    async create(req, res, next) {
      try {
        const created = await createOutlet(req.body, repo);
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
        const paramResult = OutletIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const updated = await updateOutlet(paramResult.data.id, req.body, repo);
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
        const paramResult = OutletIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const updated = await updateOutletStatus(paramResult.data.id, req.body.isActive, repo);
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
        const paramResult = OutletIdParamSchema.safeParse(req.params);
        if (!paramResult.success) {
          const details = paramResult.error.issues.map((i) => i.message).join('; ');
          return next(new ValidationError(details));
        }

        const result = await deleteOutlet(paramResult.data.id, repo);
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
