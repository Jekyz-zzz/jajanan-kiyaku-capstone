import { ValidationError } from '../../shared/errors.js';
import { orderReaderRepository } from './order-reader.repository.js';
import { LogIdParamSchema } from './order-reader.schema.js';
import { bacaPesanan, simpanHasilFinal } from './order-reader.service.js';

function parseSchema(schema, input) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'params'}: ${issue.message}`)
      .join('; ');
    throw new ValidationError(details);
  }
  return parsed.data;
}

export function createOrderReaderControllers(repo = orderReaderRepository, aiDeps = {}, accessOpts = {}) {
  return {
    async baca(req, res, next) {
      try {
        const result = await bacaPesanan(
          { text: req.body.text, outletId: req.body.outletId },
          req.user,
          repo,
          aiDeps,
          accessOpts
        );
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async simpanFinal(req, res, next) {
      try {
        const { logId } = parseSchema(LogIdParamSchema, req.params);
        const result = await simpanHasilFinal(logId, req.body, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },
  };
}
