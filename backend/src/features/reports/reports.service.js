import { assertOutletAccess } from '../../shared/outlet-access.js';
import { reportsRepository } from './reports.repository.js';

export async function getDashboardReport(
  filters = {},
  repo = reportsRepository,
  user = { role: 'ADMIN_PUSAT' },
  accessOpts = {}
) {
  if (filters.outletId) {
    await assertOutletAccess(user, filters.outletId, accessOpts);
  }
  return repo.getDashboardSummary({
    role: user.role,
    userId: user.id ?? user.sub,
    outletId: filters.outletId,
    startDate: filters.startDate,
    endDate: filters.endDate,
  });
}

export async function getSalesReport(
  filters = {},
  repo = reportsRepository,
  user = { role: 'ADMIN_PUSAT' },
  accessOpts = {}
) {
  if (filters.outletId) {
    await assertOutletAccess(user, filters.outletId, accessOpts);
  }
  return repo.getSalesReport({
    role: user.role,
    userId: user.id ?? user.sub,
    outletId: filters.outletId,
    salesChannelId: filters.salesChannelId,
    paymentMethodId: filters.paymentMethodId,
    startDate: filters.startDate,
    endDate: filters.endDate,
    limit: filters.limit,
    offset: filters.offset,
  });
}

export async function getExpensesReport(
  filters = {},
  repo = reportsRepository,
  user = { role: 'ADMIN_PUSAT' },
  accessOpts = {}
) {
  if (filters.outletId) {
    await assertOutletAccess(user, filters.outletId, accessOpts);
  }
  return repo.getExpensesReport({
    role: user.role,
    userId: user.id ?? user.sub,
    outletId: filters.outletId,
    expenseCategoryId: filters.expenseCategoryId,
    fundingSource: filters.fundingSource,
    startDate: filters.startDate,
    endDate: filters.endDate,
    limit: filters.limit,
    offset: filters.offset,
  });
}

export async function getFinancialReport(filters = {}, repo = reportsRepository) {
  return repo.getFinancialReport({
    outletId: filters.outletId,
    accountId: filters.accountId,
    startDate: filters.startDate,
    endDate: filters.endDate,
    limit: filters.limit,
    offset: filters.offset,
  });
}

export async function getHppMarginReport(filters = {}, repo = reportsRepository) {
  return repo.getHppMarginReport({
    outletId: filters.outletId,
    startDate: filters.startDate,
    endDate: filters.endDate,
  });
}

export async function getDailyReport(
  { date, outletId } = {},
  repo = reportsRepository,
  user = { role: 'ADMIN_PUSAT' },
  accessOpts = {}
) {
  if (outletId) {
    await assertOutletAccess(user, outletId, accessOpts);
  }

  const summary = await repo.getDailySummary({
    date,
    role: user.role,
    userId: user.id ?? user.sub,
    outletId,
  });
  const netProfit = summary.totalIncome - summary.totalExpense;
  const saleCount = summary.saleCount ?? 0;
  const expenseCount = summary.expenseCount ?? 0;

  return {
    date: summary.date,
    outletId: outletId ?? null,
    totalIncome: summary.totalIncome,
    totalIncomeExact: summary.totalIncomeExact ?? summary.totalIncome.toFixed(2),
    totalExpense: summary.totalExpense,
    totalExpenseExact: summary.totalExpenseExact ?? summary.totalExpense.toFixed(2),
    netProfit,
    cashIncome: summary.cashIncome,
    qrisIncome: summary.qrisIncome,
    saleCount,
    expenseCount,
    hasTransactions: saleCount > 0 || expenseCount > 0,
    discrepancyHistory: summary.discrepancyHistory ?? [],
  };
}

export async function getProductHppReport(repo = reportsRepository) {
  const products = await repo.getProductsHpp();

  return products.map((product) => {
    const marginAmount = product.sellingPrice - product.hppCost;
    const marginPercent =
      product.sellingPrice > 0
        ? Number(((marginAmount / product.sellingPrice) * 100).toFixed(2))
        : 0;

    return {
      ...product,
      marginAmount,
      marginPercent,
    };
  });
}
