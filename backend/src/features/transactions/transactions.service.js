import { NotFoundError, ValidationError } from '../../shared/errors.js';
import { assertOutletAccess } from '../../shared/outlet-access.js';
import { transactionsRepository } from './transactions.repository.js';

function sanitize(repo, tx, role) {
  if (typeof repo.sanitizeTransactionForRole === 'function') {
    return repo.sanitizeTransactionForRole(tx, role);
  }
  return transactionsRepository.sanitizeTransactionForRole(tx, role);
}

export async function listTransactions(filters, user, repo = transactionsRepository, accessOpts = {}) {
  if (filters.outletId) {
    await assertOutletAccess(user, filters.outletId, accessOpts);
  }

  const result = await repo.findTransactions({
    role: user.role,
    userId: user.id ?? user.sub,
    outletId: filters.outletId,
    cashSessionId: filters.cashSessionId,
    status: filters.status,
    transactionType: filters.transactionType,
    salesChannelId: filters.salesChannelId,
    startDate: filters.startDate,
    endDate: filters.endDate,
    limit: filters.limit,
    offset: filters.offset,
  });

  return {
    items: result.rows.map((row) => sanitize(repo, row, user.role)),
    pagination: {
      total: result.total,
      limit: filters.limit,
      offset: filters.offset,
    },
  };
}

export async function getTransactionById(transactionId, user, repo = transactionsRepository, accessOpts = {}) {
  const tx = await repo.findTransactionById(transactionId);
  if (!tx) {
    throw new NotFoundError('Transaction not found');
  }

  await assertOutletAccess(user, tx.outletId, accessOpts);
  return sanitize(repo, tx, user.role);
}

export async function createSale(payload, user, repo = transactionsRepository, accessOpts = {}) {
  await assertOutletAccess(user, payload.outletId, accessOpts);

  const created = await repo.createSaleDraft({
    outletId: payload.outletId,
    cashSessionId: payload.cashSessionId,
    salesChannelId: payload.salesChannelId,
    items: payload.items,
    shippingFee: payload.shippingFee,
    shippingSubsidy: payload.shippingSubsidy,
    platformFee: payload.platformFee,
    notes: payload.notes,
    transactionDate: payload.transactionDate,
    createdBy: user.id ?? user.sub,
  });

  return sanitize(repo, created, user.role);
}

export async function updateSale(transactionId, payload, user, repo = transactionsRepository, accessOpts = {}) {
  const authorizeFn = (outletId) => assertOutletAccess(user, outletId, accessOpts);
  const updated = await repo.updateSaleDraft(transactionId, payload, user.id ?? user.sub, authorizeFn);
  return sanitize(repo, updated, user.role);
}

export async function completeSale(transactionId, payload, user, repo = transactionsRepository, accessOpts = {}) {
  const authorizeFn = (outletId) => assertOutletAccess(user, outletId, accessOpts);
  const completed = await repo.completeSaleAtomic(transactionId, payload, user.id ?? user.sub, authorizeFn);
  return sanitize(repo, completed, user.role);
}

export async function cancelSale(transactionId, user, repo = transactionsRepository, accessOpts = {}) {
  const authorizeFn = (outletId) =>
    assertOutletAccess(user, outletId, { ...accessOpts, requireOutletAdmin: true });
  const cancelled = await repo.cancelDraftAtomic(transactionId, 'SALE', user.id ?? user.sub, authorizeFn);
  return sanitize(repo, cancelled, user.role);
}

export async function listExpenses(filters, user, repo = transactionsRepository, accessOpts = {}) {
  return listTransactions({ ...filters, transactionType: 'EXPENSE' }, user, repo, accessOpts);
}

export async function getExpenseById(transactionId, user, repo = transactionsRepository, accessOpts = {}) {
  const tx = await repo.findTransactionById(transactionId);
  if (!tx || tx.transactionTypeCode !== 'EXPENSE') {
    throw new NotFoundError('Expense transaction not found');
  }

  await assertOutletAccess(user, tx.outletId, accessOpts);
  return sanitize(repo, tx, user.role);
}

export async function createExpense(payload, user, repo = transactionsRepository, accessOpts = {}) {
  await assertOutletAccess(user, payload.outletId, accessOpts);

  if (payload.fundingSource === 'INTERNAL' && !payload.sourceAccountId) {
    throw new ValidationError('sourceAccountId is required for INTERNAL expense');
  }
  if (payload.fundingSource === 'EXTERNAL' && payload.sourceAccountId) {
    throw new ValidationError('sourceAccountId must not be provided for EXTERNAL expense');
  }

  const created = await repo.createExpenseDraft({
    outletId: payload.outletId,
    cashSessionId: payload.cashSessionId,
    expenseCategoryId: payload.expenseCategoryId,
    fundingSource: payload.fundingSource,
    sourceAccountId: payload.sourceAccountId,
    amount: payload.amount,
    notes: payload.notes,
    fundingSourceLabel: payload.fundingSourceLabel,
    externalReference: payload.externalReference,
    transactionDate: payload.transactionDate,
    createdBy: user.id ?? user.sub,
  });

  return sanitize(repo, created, user.role);
}

export async function updateExpense(transactionId, payload, user, repo = transactionsRepository, accessOpts = {}) {
  const authorizeFn = (outletId) => assertOutletAccess(user, outletId, accessOpts);
  const updated = await repo.updateExpenseDraft(transactionId, payload, user.id ?? user.sub, authorizeFn);
  return sanitize(repo, updated, user.role);
}

export async function completeExpense(transactionId, user, repo = transactionsRepository, accessOpts = {}) {
  const authorizeFn = (outletId) => assertOutletAccess(user, outletId, accessOpts);
  const completed = await repo.completeExpenseAtomic(transactionId, user.id ?? user.sub, authorizeFn);
  return sanitize(repo, completed, user.role);
}

export async function cancelExpense(transactionId, user, repo = transactionsRepository, accessOpts = {}) {
  const authorizeFn = (outletId) =>
    assertOutletAccess(user, outletId, { ...accessOpts, requireOutletAdmin: true });
  const cancelled = await repo.cancelDraftAtomic(transactionId, 'EXPENSE', user.id ?? user.sub, authorizeFn);
  return sanitize(repo, cancelled, user.role);
}
