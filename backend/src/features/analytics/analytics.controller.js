import { ValidationError } from '../../shared/errors.js';
import { analyticsRepository } from './analytics.repository.js';
import { AnalyticsDateRangeQuerySchema, AnalyticsProductsQuerySchema } from './analytics.schema.js';
import {
  getAnalyticsDailySeries,
  getAnalyticsOverview,
  getAnalyticsProducts,
} from './analytics.service.js';

function parseQuery(schema, input) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`)
      .join('; ');
    throw new ValidationError(details);
  }
  return parsed.data;
}

export function createAnalyticsControllers(repo = analyticsRepository) {
  return {
    async overview(req, res, next) {
      try {
        const filters = parseQuery(AnalyticsDateRangeQuerySchema, req.query);
        const data = await getAnalyticsOverview(filters, repo);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    async dailySeries(req, res, next) {
      try {
        const filters = parseQuery(AnalyticsDateRangeQuerySchema, req.query);
        const data = await getAnalyticsDailySeries(filters, repo);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    async products(req, res, next) {
      try {
        const filters = parseQuery(AnalyticsProductsQuerySchema, req.query);
        const data = await getAnalyticsProducts(filters, repo);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },
  };
}
