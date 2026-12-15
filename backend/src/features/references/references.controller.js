import { z } from 'zod';
import { ValidationError } from '../../shared/errors.js';
import { referencesRepository } from './references.repository.js';

const ActiveQuerySchema = z.object({
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

function parseActiveQuery(queryObj) {
  const parsed = ActiveQuerySchema.safeParse(queryObj);
  if (!parsed.success) {
    throw new ValidationError('Invalid isActive query parameter');
  }
  return parsed.data;
}

export function createReferencesControllers(repo = referencesRepository) {
  return {
    async listCategories(_req, res, next) {
      try {
        const rows = await repo.findCategories();
        res.status(200).json({ success: true, data: rows });
      } catch (err) {
        next(err);
      }
    },

    async listSalesChannels(req, res, next) {
      try {
        const filters = parseActiveQuery(req.query);
        const rows = await repo.findSalesChannels(filters);
        res.status(200).json({ success: true, data: rows });
      } catch (err) {
        next(err);
      }
    },

    async listPaymentMethods(req, res, next) {
      try {
        const filters = parseActiveQuery(req.query);
        const rows = await repo.findPaymentMethods(filters);
        res.status(200).json({ success: true, data: rows });
      } catch (err) {
        next(err);
      }
    },

    async listExpenseCategories(req, res, next) {
      try {
        const filters = parseActiveQuery(req.query);
        const rows = await repo.findExpenseCategories(filters);
        res.status(200).json({ success: true, data: rows });
      } catch (err) {
        next(err);
      }
    },
  };
}
