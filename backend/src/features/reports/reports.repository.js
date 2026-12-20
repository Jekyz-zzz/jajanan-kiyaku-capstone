import { query } from '../../shared/db.js';

function getTodayJakartaDate() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function appendTxScopeFilters(conditions, params, { role, userId, outletId, startDate, endDate, dateAlias = 't.transaction_date' }) {
  if (role !== 'ADMIN_PUSAT') {
    params.push(String(userId));
    conditions.push(
      `EXISTS (SELECT 1 FROM public.user_outlets uo WHERE uo.user_id = $${params.length}::bigint AND uo.outlet_id = t.outlet_id)`
    );
  }
  if (outletId) {
    params.push(String(outletId));
    conditions.push(`t.outlet_id = $${params.length}::bigint`);
  }
  if (startDate) {
    params.push(startDate);
    conditions.push(`(${dateAlias} AT TIME ZONE 'Asia/Jakarta')::date >= $${params.length}::date`);
  }
  if (endDate) {
    params.push(endDate);
    conditions.push(`(${dateAlias} AT TIME ZONE 'Asia/Jakarta')::date <= $${params.length}::date`);
  }
}

const ACTIVE_NON_REVERSED = `
  t.status = 'COMPLETED'
  AND NOT EXISTS (
    SELECT 1 FROM public.transactions rev
    WHERE rev.reversal_of_transaction_id = t.id
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.transactions rep
    WHERE rep.corrected_from_transaction_id = t.id
      AND rep.status = 'COMPLETED'
  )
`;

export const reportsRepository = {
  async getDashboardSummary({ role, userId, outletId, startDate, endDate } = {}) {
    const conditions = [ACTIVE_NON_REVERSED];
    const params = [];
    appendTxScopeFilters(conditions, params, { role, userId, outletId, startDate, endDate });
    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const [totalsRes, outletRes, paymentRes] = await Promise.all([
      query(
        `SELECT
           COUNT(*) FILTER (WHERE tt.code = 'SALE')::int AS "saleCount",
           COUNT(*) FILTER (WHERE tt.code = 'EXPENSE')::int AS "expenseCount",
           COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2)::text AS "totalGrossSalesExact",
           COALESCE(SUM(t.net_amount) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2)::text AS "totalRevenueExact",
           COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'EXPENSE'), 0.00)::numeric(15,2)::text AS "totalExpenseExact"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         ${whereClause}`,
        params
      ),
      query(
        `SELECT
           o.id::text AS "outletId",
           o.code AS "outletCode",
           o.name AS "outletName",
           COUNT(*) FILTER (WHERE tt.code = 'SALE')::int AS "saleCount",
           COALESCE(SUM(t.net_amount) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2)::text AS "revenueExact",
           COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'EXPENSE'), 0.00)::numeric(15,2)::text AS "expenseExact"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         JOIN public.outlets o ON o.id = t.outlet_id
         ${whereClause}
         GROUP BY o.id, o.code, o.name
         ORDER BY o.id ASC`,
        params
      ),
      query(
        `SELECT
           pm.id::text AS "paymentMethodId",
           pm.code AS "paymentMethodCode",
           pm.name AS "paymentMethodName",
           COUNT(DISTINCT t.id)::int AS "transactionCount",
           COALESCE(SUM(t.net_amount), 0.00)::numeric(15,2)::text AS "totalNetAmountExact"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         JOIN public.payments pay ON pay.transaction_id = t.id
         JOIN public.payment_methods pm ON pm.id = pay.payment_method_id
         ${whereClause} AND tt.code = 'SALE'
         GROUP BY pm.id, pm.code, pm.name
         ORDER BY pm.id ASC`,
        params
      ),
    ]);

    const totals = totalsRes.rows[0] ?? {
      saleCount: 0,
      expenseCount: 0,
      totalGrossSalesExact: '0.00',
      totalRevenueExact: '0.00',
      totalExpenseExact: '0.00',
    };

    return {
      saleCount: totals.saleCount,
      expenseCount: totals.expenseCount,
      totalTransactions: totals.saleCount + totals.expenseCount,
      totalGrossSalesExact: totals.totalGrossSalesExact,
      totalRevenueExact: totals.totalRevenueExact,
      totalExpenseExact: totals.totalExpenseExact,
      byOutlet: outletRes.rows,
      byPaymentMethod: paymentRes.rows,
    };
  },

  async getSalesReport({
    role,
    userId,
    outletId,
    salesChannelId,
    paymentMethodId,
    startDate,
    endDate,
    limit = 50,
    offset = 0,
  } = {}) {
    const conditions = [ACTIVE_NON_REVERSED, `tt.code = 'SALE'`];
    const params = [];
    appendTxScopeFilters(conditions, params, { role, userId, outletId, startDate, endDate });

    if (salesChannelId) {
      params.push(String(salesChannelId));
      conditions.push(`t.sales_channel_id = $${params.length}::bigint`);
    }
    if (paymentMethodId) {
      params.push(String(paymentMethodId));
      conditions.push(`pay.payment_method_id = $${params.length}::bigint`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const joins = `
      FROM public.transactions t
      JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
      JOIN public.outlets o ON o.id = t.outlet_id
      LEFT JOIN public.sales_channels sc ON sc.id = t.sales_channel_id
      LEFT JOIN public.payments pay ON pay.transaction_id = t.id
      LEFT JOIN public.payment_methods pm ON pm.id = pay.payment_method_id
    `;

    const totalsRes = await query(
      `SELECT
         COUNT(DISTINCT t.id)::int AS "totalCount",
         COALESCE(SUM(t.gross_amount), 0)::text AS "totalGrossExact",
         COALESCE(SUM(t.platform_fee), 0)::text AS "totalPlatformFeeExact",
         COALESCE(SUM(t.net_amount), 0)::text AS "totalNetExact",
         COALESCE(SUM(t.shipping_fee), 0)::text AS "totalShippingFeeExact",
         COALESCE(SUM(t.shipping_subsidy), 0)::text AS "totalShippingSubsidyExact"
       ${joins}
       ${whereClause}`,
      params
    );

    const dataParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT
         t.id::text AS id,
         t.transaction_number AS "transactionNumber",
         t.outlet_id::text AS "outletId",
         o.code AS "outletCode",
         o.name AS "outletName",
         t.sales_channel_id::text AS "salesChannelId",
         sc.code AS "salesChannelCode",
         sc.name AS "salesChannelName",
         pay.payment_method_id::text AS "paymentMethodId",
         pm.code AS "paymentMethodCode",
         pm.name AS "paymentMethodName",
         t.gross_amount::text AS "grossAmountExact",
         t.platform_fee::text AS "platformFeeExact",
         t.net_amount::text AS "netAmountExact",
         t.shipping_fee::text AS "shippingFeeExact",
         t.shipping_subsidy::text AS "shippingSubsidyExact",
         t.corrected_from_transaction_id::text AS "correctedFromTransactionId",
         t.transaction_date AS "transactionDate"
       ${joins}
       ${whereClause}
       ORDER BY t.transaction_date DESC, t.id DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    const totals = totalsRes.rows[0] ?? {
      totalCount: 0,
      totalGrossExact: '0.00',
      totalPlatformFeeExact: '0.00',
      totalNetExact: '0.00',
      totalShippingFeeExact: '0.00',
      totalShippingSubsidyExact: '0.00',
    };

    return { items: rows, totals };
  },

  async getExpensesReport({
    role,
    userId,
    outletId,
    expenseCategoryId,
    fundingSource,
    startDate,
    endDate,
    limit = 50,
    offset = 0,
  } = {}) {
    const conditions = [ACTIVE_NON_REVERSED, `tt.code = 'EXPENSE'`];
    const params = [];
    appendTxScopeFilters(conditions, params, { role, userId, outletId, startDate, endDate });

    if (expenseCategoryId) {
      params.push(String(expenseCategoryId));
      conditions.push(`t.expense_category_id = $${params.length}::bigint`);
    }
    if (fundingSource) {
      params.push(fundingSource);
      conditions.push(`t.funding_source = $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const joins = `
      FROM public.transactions t
      JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
      JOIN public.outlets o ON o.id = t.outlet_id
      LEFT JOIN public.expense_categories ec ON ec.id = t.expense_category_id
      LEFT JOIN public.accounts a ON a.id = t.source_account_id
    `;

    const [totalsRes, byCatRes, bySourceRes, itemsRes] = await Promise.all([
      query(
        `SELECT
           COUNT(*)::int AS "totalCount",
           COALESCE(SUM(t.gross_amount), 0)::text AS "totalAmountExact"
         ${joins}
         ${whereClause}`,
        params
      ),
      query(
        `SELECT
           ec.id::text AS "expenseCategoryId",
           ec.name AS "expenseCategoryName",
           COUNT(*)::int AS count,
           COALESCE(SUM(t.gross_amount), 0)::text AS "totalAmountExact"
         ${joins}
         ${whereClause}
         GROUP BY ec.id, ec.name
         ORDER BY ec.id ASC`,
        params
      ),
      query(
        `SELECT
           t.funding_source AS "fundingSource",
           COUNT(*)::int AS count,
           COALESCE(SUM(t.gross_amount), 0)::text AS "totalAmountExact"
         ${joins}
         ${whereClause}
         GROUP BY t.funding_source
         ORDER BY t.funding_source ASC`,
        params
      ),
      query(
        `SELECT
           t.id::text AS id,
           t.transaction_number AS "transactionNumber",
           t.outlet_id::text AS "outletId",
           o.code AS "outletCode",
           t.expense_category_id::text AS "expenseCategoryId",
           ec.name AS "expenseCategoryName",
           t.funding_source AS "fundingSource",
           t.source_account_id::text AS "sourceAccountId",
           a.code AS "sourceAccountCode",
           t.funding_source_label AS "fundingSourceLabel",
           t.external_reference AS "externalReference",
           t.gross_amount::text AS "amountExact",
           t.corrected_from_transaction_id::text AS "correctedFromTransactionId",
           t.transaction_date AS "transactionDate",
           t.notes
         ${joins}
         ${whereClause}
         ORDER BY t.transaction_date DESC, t.id DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);

    return {
      items: itemsRes.rows,
      byCategory: byCatRes.rows,
      byFundingSource: bySourceRes.rows,
      totals: totalsRes.rows[0] ?? { totalCount: 0, totalAmountExact: '0.00' },
    };
  },

  async getFinancialReport({ outletId, accountId, startDate, endDate, limit = 50, offset = 0 } = {}) {
    const mutConditions = [`t.status = 'COMPLETED'`];
    const mutParams = [];

    if (outletId) {
      mutParams.push(String(outletId));
      mutConditions.push(`t.outlet_id = $${mutParams.length}::bigint`);
    }
    if (accountId) {
      mutParams.push(String(accountId));
      mutConditions.push(`at.account_id = $${mutParams.length}::bigint`);
    }
    if (startDate) {
      mutParams.push(startDate);
      mutConditions.push(`(at.created_at AT TIME ZONE 'Asia/Jakarta')::date >= $${mutParams.length}::date`);
    }
    if (endDate) {
      mutParams.push(endDate);
      mutConditions.push(`(at.created_at AT TIME ZONE 'Asia/Jakarta')::date <= $${mutParams.length}::date`);
    }

    const whereClause = `WHERE ${mutConditions.join(' AND ')}`;

    const [balRes, cashFlowRes, mutRes] = await Promise.all([
      query(
        `SELECT
           vb.account_id::text AS "accountId",
           a.code AS "accountCode",
           a.name AS "accountName",
           vb.current_balance::text AS "currentBalanceExact"
         FROM public.v_account_balances vb
         JOIN public.accounts a ON a.id = vb.account_id
         ORDER BY vb.account_id ASC`
      ),
      query(
        `SELECT
           COALESCE(SUM(at.amount) FILTER (WHERE at.movement_type = 'IN'), 0)::text AS "totalInExact",
           COALESCE(SUM(at.amount) FILTER (WHERE at.movement_type = 'OUT'), 0)::text AS "totalOutExact",
           (
             COALESCE(SUM(at.amount) FILTER (WHERE at.movement_type = 'IN'), 0) -
             COALESCE(SUM(at.amount) FILTER (WHERE at.movement_type = 'OUT'), 0)
           )::text AS "netCashFlowExact"
         FROM public.account_transactions at
         JOIN public.transactions t ON t.id = at.transaction_id
         ${whereClause}`,
        mutParams
      ),
      query(
        `SELECT
           at.id::text AS id,
           at.transaction_id::text AS "transactionId",
           t.transaction_number AS "transactionNumber",
           tt.code AS "transactionTypeCode",
           t.outlet_id::text AS "outletId",
           o.code AS "outletCode",
           at.account_id::text AS "accountId",
           a.code AS "accountCode",
           at.movement_type AS "movementType",
           at.amount::text AS "amountExact",
           t.reversal_of_transaction_id::text AS "reversalOfTransactionId",
           at.created_at AS "createdAt"
         FROM public.account_transactions at
         JOIN public.transactions t ON t.id = at.transaction_id
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         JOIN public.accounts a ON a.id = at.account_id
         LEFT JOIN public.outlets o ON o.id = t.outlet_id
         ${whereClause}
         ORDER BY at.created_at DESC, at.id DESC
         LIMIT $${mutParams.length + 1} OFFSET $${mutParams.length + 2}`,
        [...mutParams, limit, offset]
      ),
    ]);

    return {
      balances: balRes.rows,
      cashFlowSummary: cashFlowRes.rows[0] ?? {
        totalInExact: '0.00',
        totalOutExact: '0.00',
        netCashFlowExact: '0.00',
      },
      mutations: mutRes.rows,
    };
  },

  async getHppMarginReport({ outletId, startDate, endDate } = {}) {
    const conditions = [ACTIVE_NON_REVERSED, `tt.code = 'SALE'`];
    const params = [];
    appendTxScopeFilters(conditions, params, { role: 'ADMIN_PUSAT', outletId, startDate, endDate });
    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const [perfRes, catalogRes] = await Promise.all([
      query(
        `SELECT
           p.id::text AS "productId",
           p.sku,
           p.name AS "productName",
           p.hpp_method AS "hppMethod",
           sc.id::text AS "salesChannelId",
           sc.code AS "salesChannelCode",
           COALESCE(SUM(td.quantity), 0)::text AS "totalQuantitySoldExact",
           COALESCE(SUM(td.subtotal), 0)::text AS "totalRevenueExact",
           COALESCE(SUM(td.quantity * td.base_hpp_snapshot), 0)::text AS "totalBaseHppExact",
           COALESCE(SUM(td.quantity * td.packaging_hpp_snapshot), 0)::text AS "totalPackagingHppExact",
           COALESCE(SUM(td.quantity * td.operational_hpp_snapshot), 0)::text AS "totalOperationalHppExact",
           COALESCE(SUM(td.quantity * COALESCE(td.final_hpp_snapshot, td.hpp_snapshot)), 0)::text AS "totalFinalHppExact",
           (
             COALESCE(SUM(td.subtotal), 0) -
             COALESCE(SUM(td.quantity * COALESCE(td.final_hpp_snapshot, td.hpp_snapshot)), 0)
           )::text AS "grossMarginExact"
         FROM public.transaction_details td
         JOIN public.transactions t ON t.id = td.transaction_id
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         JOIN public.products p ON p.id = td.product_id
         LEFT JOIN public.sales_channels sc ON sc.id = t.sales_channel_id
         ${whereClause}
         GROUP BY p.id, p.sku, p.name, p.hpp_method, sc.id, sc.code
         ORDER BY p.id ASC, sc.id ASC`,
        params
      ),
      query(
        `SELECT
           p.id::text AS "productId",
           p.sku,
           p.name AS "productName",
           p.hpp_method AS "hppMethod",
           sc.id::text AS "salesChannelId",
           sc.code AS "salesChannelCode",
           pp.price::text AS "sellingPriceExact",
           COALESCE(public.fn_get_product_base_hpp(p.id, CURRENT_DATE), 0)::numeric(15,2)::text AS "currentBaseHppExact",
           COALESCE(ROUND(r.batch_packaging_cost / NULLIF(r.yield_quantity, 0), 2), 0)::text AS "currentPackagingHppExact",
           COALESCE(ROUND(r.batch_operational_cost / NULLIF(r.yield_quantity, 0), 2), 0)::text AS "currentOperationalHppExact",
           (
             COALESCE(public.fn_get_product_base_hpp(p.id, CURRENT_DATE), 0)::numeric(15,2) +
             COALESCE(ROUND(r.batch_packaging_cost / NULLIF(r.yield_quantity, 0), 2), 0) +
             COALESCE(ROUND(r.batch_operational_cost / NULLIF(r.yield_quantity, 0), 2), 0)
           )::text AS "currentFinalHppExact"
         FROM public.products p
         JOIN public.product_prices pp ON pp.product_id = p.id
         JOIN public.sales_channels sc ON sc.id = pp.sales_channel_id
         LEFT JOIN LATERAL (
           SELECT yield_quantity, batch_packaging_cost, batch_operational_cost
           FROM public.product_recipes pr
           WHERE pr.product_id = p.id
             AND pr.is_active = TRUE
             AND pr.effective_from <= CURRENT_DATE
             AND (pr.effective_until IS NULL OR pr.effective_until >= CURRENT_DATE)
           ORDER BY pr.version DESC
           LIMIT 1
         ) r ON TRUE
         WHERE p.is_active = TRUE
         ORDER BY p.id ASC, sc.id ASC`
      ),
    ]);

    return {
      productPerformance: perfRes.rows,
      channelPricingAndHpp: catalogRes.rows,
    };
  },

  async getDailySummary({ date, role = 'ADMIN_PUSAT', userId, outletId } = {}) {
    const targetDate = date || getTodayJakartaDate();
    const conditions = [ACTIVE_NON_REVERSED];
    const params = [];
    appendTxScopeFilters(conditions, params, {
      role,
      userId,
      outletId,
      startDate: targetDate,
      endDate: targetDate,
    });
    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const sessConditions = [`cs.status = 'CLOSED'`, `(cs.closed_at AT TIME ZONE 'Asia/Jakarta')::date = $1::date`];
    const sessParams = [targetDate];
    if (role !== 'ADMIN_PUSAT') {
      sessParams.push(String(userId));
      sessConditions.push(
        `EXISTS (SELECT 1 FROM public.user_outlets uo WHERE uo.user_id = $${sessParams.length}::bigint AND uo.outlet_id = cs.outlet_id)`
      );
    }
    if (outletId) {
      sessParams.push(String(outletId));
      sessConditions.push(`cs.outlet_id = $${sessParams.length}::bigint`);
    }

    const [txRes, sessRes] = await Promise.all([
      query(
        `SELECT
           COALESCE(SUM(t.net_amount) FILTER (WHERE tt.code = 'SALE'), 0)::float8 AS "totalIncome",
           COALESCE(SUM(t.net_amount) FILTER (WHERE tt.code = 'SALE'), 0)::text AS "totalIncomeExact",
           COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'EXPENSE'), 0)::float8 AS "totalExpense",
           COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'EXPENSE'), 0)::text AS "totalExpenseExact",
           COALESCE(SUM(t.net_amount) FILTER (WHERE tt.code = 'SALE' AND pm.code = 'CASH'), 0)::float8 AS "cashIncome",
           COALESCE(SUM(t.net_amount) FILTER (WHERE tt.code = 'SALE' AND pm.code = 'QRIS'), 0)::float8 AS "qrisIncome",
           COUNT(*) FILTER (WHERE tt.code = 'SALE')::int AS "saleCount",
           COUNT(*) FILTER (WHERE tt.code = 'EXPENSE')::int AS "expenseCount"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         LEFT JOIN public.payments pay ON pay.transaction_id = t.id
         LEFT JOIN public.payment_methods pm ON pm.id = pay.payment_method_id
         ${whereClause}`,
        params
      ),
      query(
        `SELECT
           cs.id::text AS id,
           cs.outlet_id::text AS "outletId",
           o.code AS "outletCode",
           cs.cash_discrepancy::float8 AS "cashDiscrepancy",
           cs.qris_discrepancy::float8 AS "qrisDiscrepancy",
           (cs.cash_discrepancy + cs.qris_discrepancy)::float8 AS "totalDiscrepancy",
           cs.cash_discrepancy::text AS "cashDiscrepancyExact",
           cs.qris_discrepancy::text AS "qrisDiscrepancyExact"
         FROM public.cash_sessions cs
         JOIN public.outlets o ON o.id = cs.outlet_id
         WHERE ${sessConditions.join(' AND ')}
         ORDER BY cs.closed_at DESC`,
        sessParams
      ),
    ]);

    const row = txRes.rows[0] ?? {};
    return {
      date: targetDate,
      totalIncome: Number(row.totalIncome ?? 0),
      totalIncomeExact: row.totalIncomeExact ?? '0.00',
      totalExpense: Number(row.totalExpense ?? 0),
      totalExpenseExact: row.totalExpenseExact ?? '0.00',
      cashIncome: Number(row.cashIncome ?? 0),
      qrisIncome: Number(row.qrisIncome ?? 0),
      saleCount: row.saleCount ?? 0,
      expenseCount: row.expenseCount ?? 0,
      discrepancyHistory: sessRes.rows,
    };
  },

  /**
   * Backward-compatible product HPP list (for AI context or legacy callers) using final HPP.
   */
  async getProductsHpp() {
    const { rows } = await query(
      `SELECT
         p.id::text AS id,
         p.name,
         c.name AS category,
         COALESCE(pp.price, 0)::float8 AS "sellingPrice",
         (
           COALESCE(public.fn_get_product_base_hpp(p.id, CURRENT_DATE), 0)::numeric(15,2) +
           COALESCE(ROUND(r.batch_packaging_cost / NULLIF(r.yield_quantity, 0), 2), 0) +
           COALESCE(ROUND(r.batch_operational_cost / NULLIF(r.yield_quantity, 0), 2), 0)
         )::float8 AS "hppCost"
       FROM public.products p
       LEFT JOIN public.categories c ON c.id = p.category_id
       LEFT JOIN public.sales_channels sc ON sc.code = 'OFFLINE'
       LEFT JOIN public.product_prices pp ON pp.product_id = p.id AND pp.sales_channel_id = sc.id
       LEFT JOIN LATERAL (
         SELECT yield_quantity, batch_packaging_cost, batch_operational_cost
         FROM public.product_recipes pr
         WHERE pr.product_id = p.id
           AND pr.is_active = TRUE
           AND pr.effective_from <= CURRENT_DATE
           AND (pr.effective_until IS NULL OR pr.effective_until >= CURRENT_DATE)
         ORDER BY pr.version DESC
         LIMIT 1
       ) r ON TRUE
       WHERE p.is_active = TRUE
       ORDER BY p.id ASC`
    );
    return rows;
  },
};
