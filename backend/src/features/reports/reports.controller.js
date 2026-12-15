import { ValidationError } from '../../shared/errors.js';
import { reportsRepository } from './reports.repository.js';
import {
  DailyReportQuerySchema,
  DateRangeOutletQuerySchema,
  ExpensesReportQuerySchema,
  FinancialReportQuerySchema,
  SalesReportQuerySchema,
} from './reports.schema.js';
import {
  getDailyReport,
  getDashboardReport,
  getExpensesReport,
  getFinancialReport,
  getHppMarginReport,
  getSalesReport,
} from './reports.service.js';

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

export function createReportsControllers(repo = reportsRepository, accessOpts = {}) {
  return {
    async dashboard(req, res, next) {
      try {
        const filters = parseQuery(DateRangeOutletQuerySchema, req.query);
        const data = await getDashboardReport(filters, repo, req.user, accessOpts);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    async sales(req, res, next) {
      try {
        const filters = parseQuery(SalesReportQuerySchema, req.query);
        const data = await getSalesReport(filters, repo, req.user, accessOpts);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    async expenses(req, res, next) {
      try {
        const filters = parseQuery(ExpensesReportQuerySchema, req.query);
        const data = await getExpensesReport(filters, repo, req.user, accessOpts);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    async financial(req, res, next) {
      try {
        const filters = parseQuery(FinancialReportQuerySchema, req.query);
        const data = await getFinancialReport(filters, repo);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    async hppMargin(req, res, next) {
      try {
        const filters = parseQuery(DateRangeOutletQuerySchema, req.query);
        const data = await getHppMarginReport(filters, repo);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    async daily(req, res, next) {
      try {
        const filters = parseQuery(DailyReportQuerySchema, req.query);
        const data = await getDailyReport(filters, repo, req.user, accessOpts);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },
  };
}
