import { ValidationError } from '../../shared/errors.js';
import { correctionRequestsRepository } from './correction-requests.repository.js';
import {
  CorrectionRequestIdParamSchema,
  ListCorrectionRequestsQuerySchema,
} from './correction-requests.schema.js';
import {
  approveCorrectionRequest,
  getCorrectionRequestById,
  listCorrectionRequests,
  rejectCorrectionRequest,
  submitCorrectionRequest,
} from './correction-requests.service.js';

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

export function createCorrectionRequestsControllers(repo = correctionRequestsRepository, accessOpts = {}) {
  return {
    async submit(req, res, next) {
      try {
        const { id } = parseSchema(CorrectionRequestIdParamSchema, req.params);
        const result = await submitCorrectionRequest(id, req.body, req.user, repo, accessOpts);
        res.status(201).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async list(req, res, next) {
      try {
        const filters = parseSchema(ListCorrectionRequestsQuerySchema, req.query);
        const result = await listCorrectionRequests(filters, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async getById(req, res, next) {
      try {
        const { id } = parseSchema(CorrectionRequestIdParamSchema, req.params);
        const result = await getCorrectionRequestById(id, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async approve(req, res, next) {
      try {
        const { id } = parseSchema(CorrectionRequestIdParamSchema, req.params);
        const result = await approveCorrectionRequest(id, req.body, req.user, repo);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async reject(req, res, next) {
      try {
        const { id } = parseSchema(CorrectionRequestIdParamSchema, req.params);
        const result = await rejectCorrectionRequest(id, req.body, req.user, repo);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },
  };
}
