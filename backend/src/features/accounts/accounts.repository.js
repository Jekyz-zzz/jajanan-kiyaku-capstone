import { query } from '../../shared/db.js';

export const accountsRepository = {
  /**
   * Fetch active account balances directly from public.v_account_balances.
   */
  async findAccountBalances() {
    const { rows } = await query(
      `SELECT
         v.account_id::text AS "accountId",
         v.account_code AS "accountCode",
         v.account_name AS "accountName",
         v.account_type AS "accountType",
         v.current_balance::float8 AS "currentBalance",
         v.current_balance::text AS "currentBalanceExact"
       FROM public.v_account_balances v
       JOIN public.accounts a ON a.id = v.account_id
       WHERE a.is_active = TRUE
       ORDER BY
         CASE v.account_code
           WHEN 'CASH' THEN 1
           WHEN 'BANK' THEN 2
           WHEN 'QRIS' THEN 3
           ELSE 4
         END,
         v.account_id ASC`
    );
    return rows;
  },

  /**
   * Fetch a single account by BIGINT ID.
   * @param {string} accountId
   */
  async findAccountById(accountId) {
    const { rows } = await query(
      `SELECT
         id::text AS id,
         code,
         name,
         account_type AS "accountType",
         is_active AS "isActive"
       FROM public.accounts
       WHERE id = $1::bigint
       LIMIT 1`,
      [String(accountId)]
    );
    return rows[0] ?? null;
  },

  /**
   * Fetch paginated read-only mutations for a specific account.
   * @param {{ accountId: string, startDate?: string, endDate?: string, limit: number, offset: number }} params
   */
  async findAccountMutations({ accountId, startDate, endDate, limit, offset }) {
    const conditions = ['at.account_id = $1::bigint'];
    const params = [String(accountId)];

    if (startDate) {
      params.push(startDate);
      conditions.push(`t.transaction_date >= ($${params.length}::date::timestamp AT TIME ZONE 'Asia/Jakarta')`);
    }
    if (endDate) {
      params.push(endDate);
      conditions.push(`t.transaction_date < (($${params.length}::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')`);
    }

    const whereClause = conditions.join(' AND ');

    const { rows: countRows } = await query(
      `SELECT COUNT(*)::int AS total
       FROM public.account_transactions at
       JOIN public.transactions t ON t.id = at.transaction_id
       WHERE ${whereClause}`,
      params
    );
    const total = countRows[0]?.total ?? 0;

    const dataParams = [...params, limit, offset];
    const limitIdx = dataParams.length - 1;
    const offsetIdx = dataParams.length;

    const { rows } = await query(
      `SELECT
         at.id::text AS id,
         at.transaction_id::text AS "transactionId",
         at.account_id::text AS "accountId",
         at.movement_type AS "movementType",
         at.amount::float8 AS amount,
         at.amount::text AS "amountExact",
         at.created_by::text AS "createdBy",
         at.created_at AS "createdAt",
         t.transaction_number AS "transactionNumber",
         t.transaction_date AS "transactionDate",
         t.status AS "transactionStatus",
         t.notes,
         tt.code AS "transactionTypeCode",
         tt.name AS "transactionTypeName",
         t.outlet_id::text AS "outletId",
         o.name AS "outletName"
       FROM public.account_transactions at
       JOIN public.transactions t ON t.id = at.transaction_id
       JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
       LEFT JOIN public.outlets o ON o.id = t.outlet_id
       WHERE ${whereClause}
       ORDER BY t.transaction_date DESC, at.created_at DESC, at.id DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      dataParams
    );

    return { rows, total };
  },
};
