import { ValidationError } from '../../shared/errors.js';
import { cashSessionsRepository } from './cash-sessions.repository.js';
import {
  CashSessionIdParamSchema,
  CurrentCashSessionQuerySchema,
  ListCashSessionsQuerySchema,
} from './cash-sessions.schema.js';
import {
  closeCashSession,
  getCashSessionById,
  getCurrentCashSession,
  listCashSessions,
  openCashSession,
} from './cash-sessions.service.js';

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

export function createCashSessionsControllers(repo = cashSessionsRepository, accessOpts = {}) {
  return {
    async list(req, res, next) {
      try {
        const filters = parseSchema(ListCashSessionsQuerySchema, req.query);
        const result = await listCashSessions(filters, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async current(req, res, next) {
      try {
        const { outletId } = parseSchema(CurrentCashSessionQuerySchema, req.query);
        const session = await getCurrentCashSession(outletId, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: session });
      } catch (err) {
        next(err);
      }
    },

    async getById(req, res, next) {
      try {
        const { id } = parseSchema(CashSessionIdParamSchema, req.params);
        const session = await getCashSessionById(id, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: session });
      } catch (err) {
        next(err);
      }
    },

    async open(req, res, next) {
      try {
        const session = await openCashSession(req.body, req.user, repo);
        res.status(201).json({ success: true, data: session });
      } catch (err) {
        next(err);
      }
    },

    async close(req, res, next) {
      try {
        const { id } = parseSchema(CashSessionIdParamSchema, req.params);
        const result = await closeCashSession(id, req.body, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },
  };
}
