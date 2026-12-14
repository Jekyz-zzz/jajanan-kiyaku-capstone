import { ValidationError } from '../../shared/errors.js';
import { transactionsRepository } from './transactions.repository.js';
import { ListTransactionsQuerySchema, TransactionIdParamSchema } from './transactions.schema.js';
import {
  cancelExpense,
  cancelSale,
  completeExpense,
  completeSale,
  createExpense,
  createSale,
  getExpenseById,
  getTransactionById,
  listExpenses,
  listTransactions,
  updateExpense,
  updateSale,
} from './transactions.service.js';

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

export function createTransactionsControllers(repo = transactionsRepository, accessOpts = {}) {
  return {
    async list(req, res, next) {
      try {
        const filters = parseSchema(ListTransactionsQuerySchema, req.query);
        const result = await listTransactions(filters, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async getById(req, res, next) {
      try {
        const { id } = parseSchema(TransactionIdParamSchema, req.params);
        const result = await getTransactionById(id, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async create(req, res, next) {
      try {
        const result = await createSale(req.body, req.user, repo, accessOpts);
        res.status(201).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async update(req, res, next) {
      try {
        const { id } = parseSchema(TransactionIdParamSchema, req.params);
        const result = await updateSale(id, req.body, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async complete(req, res, next) {
      try {
        const { id } = parseSchema(TransactionIdParamSchema, req.params);
        const result = await completeSale(id, req.body, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async cancel(req, res, next) {
      try {
        const { id } = parseSchema(TransactionIdParamSchema, req.params);
        const result = await cancelSale(id, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },
  };
}

export function createExpensesControllers(repo = transactionsRepository, accessOpts = {}) {
  return {
    async list(req, res, next) {
      try {
        const filters = parseSchema(ListTransactionsQuerySchema, req.query);
        const result = await listExpenses(filters, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async getById(req, res, next) {
      try {
        const { id } = parseSchema(TransactionIdParamSchema, req.params);
        const result = await getExpenseById(id, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async create(req, res, next) {
      try {
        const result = await createExpense(req.body, req.user, repo, accessOpts);
        res.status(201).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async update(req, res, next) {
      try {
        const { id } = parseSchema(TransactionIdParamSchema, req.params);
        const result = await updateExpense(id, req.body, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async complete(req, res, next) {
      try {
        const { id } = parseSchema(TransactionIdParamSchema, req.params);
        const result = await completeExpense(id, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async cancel(req, res, next) {
      try {
        const { id } = parseSchema(TransactionIdParamSchema, req.params);
        const result = await cancelExpense(id, req.user, repo, accessOpts);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },
  };
}
