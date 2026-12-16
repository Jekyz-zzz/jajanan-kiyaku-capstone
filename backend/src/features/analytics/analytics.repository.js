import { query } from '../../shared/db.js';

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

function appendScopeFilters(conditions, params, { outletId, startDate, endDate }) {
  if (outletId) {
    params.push(String(outletId));
    conditions.push(`t.outlet_id = $${params.length}::bigint`);
  }
  if (startDate) {
    params.push(startDate);
    conditions.push(`t.transaction_date >= ($${params.length}::date::timestamp AT TIME ZONE 'Asia/Jakarta')`);
  }
  if (endDate) {
    params.push(endDate);
    conditions.push(`t.transaction_date < (($${params.length}::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')`);
  }
}

export const analyticsRepository = {
  async getOverview({ startDate, endDate, outletId } = {}) {
    const conditions = [ACTIVE_NON_REVERSED];
    const params = [];
    appendScopeFilters(conditions, params, { outletId, startDate, endDate });
    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const [kpiRes, balancesRes, byOutletRes, byPaymentRes, byChannelRes, byExpenseCatRes] = await Promise.all([
      query(
        `WITH filtered_tx AS (
           SELECT
             t.id,
             t.transaction_type_id,
             t.gross_amount,
             t.platform_fee,
             t.net_amount,
             t.funding_source
           FROM public.transactions t
           ${whereClause}
         ),
         tx_hpp AS (
           SELECT
             td.transaction_id,
             COALESCE(SUM(td.quantity * COALESCE(td.final_hpp_snapshot, td.hpp_snapshot)), 0)::numeric(15,2) AS hpp_total
           FROM public.transaction_details td
           WHERE td.transaction_id IN (SELECT id FROM filtered_tx)
           GROUP BY td.transaction_id
         )
         SELECT
           COUNT(*) FILTER (WHERE tt.code = 'SALE')::int AS "saleCount",
           COUNT(*) FILTER (WHERE tt.code = 'EXPENSE')::int AS "expenseCount",
           COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2)::text AS "grossSalesExact",
           COALESCE(SUM(t.platform_fee) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2)::text AS "platformFeeExact",
           COALESCE(SUM(t.net_amount) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2)::text AS "netSalesExact",
           COALESCE(
             ROUND(
               SUM(t.gross_amount) FILTER (WHERE tt.code = 'SALE') /
               NULLIF(COUNT(*) FILTER (WHERE tt.code = 'SALE'), 0),
               2
             ),
             0.00
           )::numeric(15,2)::text AS "averageTransactionValueExact",
           COALESCE(SUM(th.hpp_total) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2)::text AS "totalHppExact",
           (
             COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'SALE'), 0.00) -
             COALESCE(SUM(th.hpp_total) FILTER (WHERE tt.code = 'SALE'), 0.00)
           )::numeric(15,2)::text AS "grossProfitExact",
           COALESCE(
             SUM(t.gross_amount) FILTER (WHERE tt.code = 'EXPENSE' AND t.funding_source = 'INTERNAL'),
             0.00
           )::numeric(15,2)::text AS "internalExpensesExact",
           COALESCE(
             SUM(t.gross_amount) FILTER (WHERE tt.code = 'EXPENSE' AND t.funding_source = 'EXTERNAL'),
             0.00
           )::numeric(15,2)::text AS "externalExpensesExact"
         FROM filtered_tx t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         LEFT JOIN tx_hpp th ON th.transaction_id = t.id`,
        params
      ),
      query(
        `SELECT
           vb.account_id::text AS "accountId",
           a.code AS "accountCode",
           a.name AS "accountName",
           a.account_type AS "accountType",
           vb.current_balance::numeric(15,2)::text AS "currentBalanceExact"
         FROM public.v_account_balances vb
         JOIN public.accounts a ON a.id = vb.account_id
         ORDER BY vb.account_id ASC`
      ),
      query(
        `SELECT
           o.id::text AS "outletId",
           o.code AS "outletCode",
           o.name AS "outletName",
           COUNT(*) FILTER (WHERE tt.code = 'SALE')::int AS "saleCount",
           COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2)::text AS "grossSalesExact",
           COALESCE(SUM(t.platform_fee) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2)::text AS "platformFeeExact",
           COALESCE(SUM(t.net_amount) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2)::text AS "netSalesExact",
           COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'EXPENSE' AND t.funding_source = 'INTERNAL'), 0.00)::numeric(15,2)::text AS "internalExpensesExact",
           COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'EXPENSE' AND t.funding_source = 'EXTERNAL'), 0.00)::numeric(15,2)::text AS "externalExpensesExact"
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
           COALESCE(SUM(t.gross_amount), 0.00)::numeric(15,2)::text AS "grossSalesExact",
           COALESCE(SUM(t.platform_fee), 0.00)::numeric(15,2)::text AS "platformFeeExact",
           COALESCE(SUM(t.net_amount), 0.00)::numeric(15,2)::text AS "netSalesExact"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         JOIN public.payments pay ON pay.transaction_id = t.id
         JOIN public.payment_methods pm ON pm.id = pay.payment_method_id
         ${whereClause} AND tt.code = 'SALE'
         GROUP BY pm.id, pm.code, pm.name
         ORDER BY pm.id ASC`,
        params
      ),
      query(
        `SELECT
           sc.id::text AS "salesChannelId",
           sc.code AS "salesChannelCode",
           sc.name AS "salesChannelName",
           COUNT(*)::int AS "transactionCount",
           COALESCE(SUM(t.gross_amount), 0.00)::numeric(15,2)::text AS "grossSalesExact",
           COALESCE(SUM(t.platform_fee), 0.00)::numeric(15,2)::text AS "platformFeeExact",
           COALESCE(SUM(t.net_amount), 0.00)::numeric(15,2)::text AS "netSalesExact"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         JOIN public.sales_channels sc ON sc.id = t.sales_channel_id
         ${whereClause} AND tt.code = 'SALE'
         GROUP BY sc.id, sc.code, sc.name
         ORDER BY sc.id ASC`,
        params
      ),
      query(
        `SELECT
           ec.id::text AS "expenseCategoryId",
           ec.name AS "expenseCategoryName",
           COUNT(*)::int AS "expenseCount",
           COALESCE(SUM(t.gross_amount) FILTER (WHERE t.funding_source = 'INTERNAL'), 0.00)::numeric(15,2)::text AS "internalExpensesExact",
           COALESCE(SUM(t.gross_amount) FILTER (WHERE t.funding_source = 'EXTERNAL'), 0.00)::numeric(15,2)::text AS "externalExpensesExact"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         LEFT JOIN public.expense_categories ec ON ec.id = t.expense_category_id
         ${whereClause} AND tt.code = 'EXPENSE'
         GROUP BY ec.id, ec.name
         ORDER BY ec.id ASC NULLS LAST`,
        params
      ),
    ]);

    const row = kpiRes.rows[0] ?? {
      saleCount: 0,
      expenseCount: 0,
      grossSalesExact: '0.00',
      platformFeeExact: '0.00',
      netSalesExact: '0.00',
      averageTransactionValueExact: '0.00',
      totalHppExact: '0.00',
      grossProfitExact: '0.00',
      internalExpensesExact: '0.00',
      externalExpensesExact: '0.00',
    };

    return {
      meta: {
        dataSource: 'POS',
        timezone: 'Asia/Jakarta',
        startDate,
        endDate,
        outletId: outletId ? String(outletId) : null,
      },
      sales: {
        saleCount: row.saleCount,
        grossSalesExact: row.grossSalesExact,
        platformFeeExact: row.platformFeeExact,
        netSalesExact: row.netSalesExact,
        averageTransactionValueExact: row.averageTransactionValueExact,
      },
      expenses: {
        expenseCount: row.expenseCount,
        internalExpensesExact: row.internalExpensesExact,
        externalExpensesExact: row.externalExpensesExact,
      },
      profitability: {
        totalHppExact: row.totalHppExact,
        grossProfitExact: row.grossProfitExact,
      },
      accountBalances: balancesRes.rows,
      byOutlet: byOutletRes.rows,
      byPaymentMethod: byPaymentRes.rows,
      bySalesChannel: byChannelRes.rows,
      byExpenseCategory: byExpenseCatRes.rows,
    };
  },

  async getDailySeries({ startDate, endDate, outletId } = {}) {
    const params = [startDate, endDate];
    const txConditions = [
      ACTIVE_NON_REVERSED,
      `t.transaction_date >= ($1::date::timestamp AT TIME ZONE 'Asia/Jakarta')`,
      `t.transaction_date < (($2::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')`,
    ];

    if (outletId) {
      params.push(String(outletId));
      txConditions.push(`t.outlet_id = $${params.length}::bigint`);
    }

    const { rows } = await query(
      `WITH calendar AS (
         SELECT gs::date AS d
         FROM generate_series($1::date, $2::date, interval '1 day') AS gs
       ),
       filtered_tx AS (
         SELECT
           t.id,
           t.transaction_type_id,
           t.transaction_date,
           t.gross_amount,
           t.platform_fee,
           t.net_amount,
           t.funding_source
         FROM public.transactions t
         WHERE ${txConditions.join(' AND ')}
       ),
       tx_hpp AS (
         SELECT
           td.transaction_id,
           COALESCE(SUM(td.quantity * COALESCE(td.final_hpp_snapshot, td.hpp_snapshot)), 0)::numeric(15,2) AS hpp_total
         FROM public.transaction_details td
         WHERE td.transaction_id IN (SELECT id FROM filtered_tx)
         GROUP BY td.transaction_id
       ),
       daily_agg AS (
         SELECT
           (t.transaction_date AT TIME ZONE 'Asia/Jakarta')::date AS tx_date,
           COUNT(*) FILTER (WHERE tt.code = 'SALE')::int AS sale_count,
           COUNT(*) FILTER (WHERE tt.code = 'EXPENSE')::int AS expense_count,
           COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2) AS gross_sales,
           COALESCE(SUM(t.platform_fee) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2) AS platform_fee,
           COALESCE(SUM(t.net_amount) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2) AS net_sales,
           COALESCE(SUM(th.hpp_total) FILTER (WHERE tt.code = 'SALE'), 0.00)::numeric(15,2) AS total_hpp,
           COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'EXPENSE' AND t.funding_source = 'INTERNAL'), 0.00)::numeric(15,2) AS internal_expenses,
           COALESCE(SUM(t.gross_amount) FILTER (WHERE tt.code = 'EXPENSE' AND t.funding_source = 'EXTERNAL'), 0.00)::numeric(15,2) AS external_expenses
         FROM filtered_tx t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         LEFT JOIN tx_hpp th ON th.transaction_id = t.id
         GROUP BY (t.transaction_date AT TIME ZONE 'Asia/Jakarta')::date
       )
       SELECT
         to_char(c.d, 'YYYY-MM-DD') AS date,
         (EXTRACT(ISODOW FROM c.d)::int - 1) AS "dayOfWeek",
         (EXTRACT(ISODOW FROM c.d)::int IN (6, 7)) AS "isWeekend",
         COALESCE(da.sale_count, 0)::int AS "saleCount",
         COALESCE(da.expense_count, 0)::int AS "expenseCount",
         COALESCE(da.gross_sales, 0.00)::numeric(15,2)::text AS "grossSalesExact",
         COALESCE(da.platform_fee, 0.00)::numeric(15,2)::text AS "platformFeeExact",
         COALESCE(da.net_sales, 0.00)::numeric(15,2)::text AS "netSalesExact",
         COALESCE(da.total_hpp, 0.00)::numeric(15,2)::text AS "totalHppExact",
         (COALESCE(da.gross_sales, 0.00) - COALESCE(da.total_hpp, 0.00))::numeric(15,2)::text AS "grossProfitExact",
         COALESCE(da.internal_expenses, 0.00)::numeric(15,2)::text AS "internalExpensesExact",
         COALESCE(da.external_expenses, 0.00)::numeric(15,2)::text AS "externalExpensesExact"
       FROM calendar c
       LEFT JOIN daily_agg da ON da.tx_date = c.d
       ORDER BY c.d ASC`,
      params
    );

    return {
      meta: {
        dataSource: 'POS',
        timezone: 'Asia/Jakarta',
        startDate,
        endDate,
        outletId: outletId ? String(outletId) : null,
      },
      series: rows,
    };
  },

  async getProducts({ startDate, endDate, outletId, salesChannelId, itemType, limit = 100, offset = 0 } = {}) {
    const conditions = [ACTIVE_NON_REVERSED, `tt.code = 'SALE'`];
    const params = [];
    appendScopeFilters(conditions, params, { outletId, startDate, endDate });

    if (salesChannelId) {
      params.push(String(salesChannelId));
      conditions.push(`t.sales_channel_id = $${params.length}::bigint`);
    }
    if (itemType) {
      params.push(itemType);
      conditions.push(`p.item_type = $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const baseFrom = `
      FROM public.transaction_details td
      JOIN public.transactions t ON t.id = td.transaction_id
      JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
      JOIN public.products p ON p.id = td.product_id
      LEFT JOIN public.categories c ON c.id = p.category_id
      LEFT JOIN public.sales_channels sc ON sc.id = t.sales_channel_id
    `;

    const [totalsRes, itemsRes] = await Promise.all([
      query(
        `SELECT
           COUNT(DISTINCT (p.id, COALESCE(t.sales_channel_id, 0)))::int AS "totalRows",
           COALESCE(SUM(td.quantity), 0.000)::numeric(15,3)::text AS "totalQuantitySoldExact",
           COALESCE(SUM(td.subtotal), 0.00)::numeric(15,2)::text AS "totalRevenueExact",
           CASE
             WHEN COUNT(COALESCE(td.final_hpp_snapshot, td.hpp_snapshot)) = 0 THEN NULL
             ELSE SUM(td.quantity * COALESCE(td.final_hpp_snapshot, td.hpp_snapshot))::numeric(15,2)::text
           END AS "totalHppExact"
         ${baseFrom}
         ${whereClause}`,
        params
      ),
      query(
        `SELECT
           p.id::text AS "productId",
           p.sku,
           p.name AS "productName",
           p.item_type AS "itemType",
           p.variant AS "variant",
           c.id::text AS "categoryId",
           c.name AS "categoryName",
           sc.id::text AS "salesChannelId",
           sc.code AS "salesChannelCode",
           sc.name AS "salesChannelName",
           COALESCE(SUM(td.quantity), 0.000)::numeric(15,3)::text AS "quantitySoldExact",
           COALESCE(SUM(td.subtotal), 0.00)::numeric(15,2)::text AS "revenueExact",
           CASE
             WHEN COUNT(COALESCE(td.final_hpp_snapshot, td.hpp_snapshot)) = 0 THEN NULL
             ELSE SUM(td.quantity * COALESCE(td.final_hpp_snapshot, td.hpp_snapshot))::numeric(15,2)::text
           END AS "totalHppExact",
           (COUNT(td.final_hpp_snapshot) > 0) AS "hasFinalHppSnapshot",
           CASE
             WHEN COUNT(COALESCE(td.final_hpp_snapshot, td.hpp_snapshot)) = 0 THEN NULL
             ELSE (
               COALESCE(SUM(td.subtotal), 0.00) -
               SUM(td.quantity * COALESCE(td.final_hpp_snapshot, td.hpp_snapshot))
             )::numeric(15,2)::text
           END AS "grossProfitExact"
         ${baseFrom}
         ${whereClause}
         GROUP BY p.id, p.sku, p.name, p.item_type, p.variant, c.id, c.name, sc.id, sc.code, sc.name
         ORDER BY SUM(td.subtotal) DESC, p.id ASC, sc.id ASC NULLS LAST
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);

    const totals = totalsRes.rows[0] ?? {
      totalRows: 0,
      totalQuantitySoldExact: '0.000',
      totalRevenueExact: '0.00',
      totalHppExact: null,
    };

    return {
      meta: {
        dataSource: 'POS',
        timezone: 'Asia/Jakarta',
        startDate,
        endDate,
        outletId: outletId ? String(outletId) : null,
        salesChannelId: salesChannelId ? String(salesChannelId) : null,
        itemType: itemType ?? null,
        limit,
        offset,
      },
      items: itemsRes.rows,
      totals,
    };
  },
};
