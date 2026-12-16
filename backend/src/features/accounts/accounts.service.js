import { NotFoundError } from '../../shared/errors.js';
import { accountsRepository } from './accounts.repository.js';

/**
 * Retrieve active account balances directly from v_account_balances without recalculating fees.
 * @param {typeof accountsRepository} [repo]
 */
export async function getAccountBalances(repo = accountsRepository) {
  const rows = (await repo.findAccountBalances()) || [];

  return rows.map((row) => ({
    accountId: String(row.accountId),
    accountCode: row.accountCode,
    accountName: row.accountName,
    accountType: row.accountType,
    currentBalance: Number(row.currentBalance ?? 0),
    currentBalanceExact:
      row.currentBalanceExact != null ? String(row.currentBalanceExact) : String(row.currentBalance ?? '0'),
  }));
}

/**
 * Retrieve paginated mutations for a single account.
 * @param {string} accountId
 * @param {{ startDate?: string, endDate?: string, limit: number, offset: number }} filters
 * @param {typeof accountsRepository} [repo]
 */
export async function getAccountMutations(accountId, filters, repo = accountsRepository) {
  const account = await repo.findAccountById(String(accountId));
  if (!account) {
    throw new NotFoundError('Account not found');
  }

  const { rows, total } = await repo.findAccountMutations({
    accountId: String(account.id),
    startDate: filters.startDate,
    endDate: filters.endDate,
    limit: filters.limit,
    offset: filters.offset,
  });

  const mutations = (rows || []).map((row) => ({
    id: String(row.id),
    transactionId: String(row.transactionId),
    accountId: String(row.accountId),
    movementType: row.movementType,
    amount: Number(row.amount),
    amountExact: row.amountExact != null ? String(row.amountExact) : String(row.amount),
    createdBy: String(row.createdBy),
    createdAt: row.createdAt,
    transactionNumber: row.transactionNumber,
    transactionDate: row.transactionDate,
    transactionStatus: row.transactionStatus,
    notes: row.notes ?? null,
    transactionTypeCode: row.transactionTypeCode,
    transactionTypeName: row.transactionTypeName,
    outletId: row.outletId != null ? String(row.outletId) : null,
    outletName: row.outletName ?? null,
  }));

  return {
    account: {
      id: String(account.id),
      code: account.code,
      name: account.name,
      accountType: account.accountType,
    },
    mutations,
    pagination: {
      total,
      limit: filters.limit,
      offset: filters.offset,
    },
  };
}
