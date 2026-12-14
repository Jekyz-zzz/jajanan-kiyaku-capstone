import { pool, query } from '../../shared/db.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors.js';

function mapSessionRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outletId,
    outletCode: row.outletCode,
    outletName: row.outletName,
    openedBy: row.openedBy,
    openedByName: row.openedByName ?? null,
    closedBy: row.closedBy ?? null,
    closedByName: row.closedByName ?? null,
    openingCashExact: row.openingCashExact,
    openingQrisExact: row.openingQrisExact,
    systemCashExact: row.systemCashExact ?? null,
    systemQrisExact: row.systemQrisExact ?? null,
    actualCashExact: row.actualCashExact ?? null,
    actualQrisExact: row.actualQrisExact ?? null,
    cashDiscrepancyExact: row.cashDiscrepancyExact ?? null,
    qrisDiscrepancyExact: row.qrisDiscrepancyExact ?? null,
    openingNotes: row.openingNotes ?? null,
    closingNotes: row.closingNotes ?? null,
    status: row.status,
    openedAt: row.openedAt,
    closedAt: row.closedAt ?? null,
  };
}

const SESSION_SELECT_FIELDS = `
  cs.id::text AS id,
  cs.outlet_id::text AS "outletId",
  o.code AS "outletCode",
  o.name AS "outletName",
  cs.opened_by::text AS "openedBy",
  u_open.name AS "openedByName",
  cs.closed_by::text AS "closedBy",
  u_close.name AS "closedByName",
  cs.opening_cash::text AS "openingCashExact",
  cs.opening_qris::text AS "openingQrisExact",
  cs.system_cash::text AS "systemCashExact",
  cs.system_qris::text AS "systemQrisExact",
  cs.actual_cash::text AS "actualCashExact",
  cs.actual_qris::text AS "actualQrisExact",
  cs.cash_discrepancy::text AS "cashDiscrepancyExact",
  cs.qris_discrepancy::text AS "qrisDiscrepancyExact",
  cs.opening_notes AS "openingNotes",
  cs.closing_notes AS "closingNotes",
  cs.status,
  cs.opened_at AS "openedAt",
  cs.closed_at AS "closedAt"
`;

const SESSION_JOINS = `
  FROM public.cash_sessions cs
  JOIN public.outlets o ON o.id = cs.outlet_id
  JOIN public.users u_open ON u_open.id = cs.opened_by
  LEFT JOIN public.users u_close ON u_close.id = cs.closed_by
`;

export const cashSessionsRepository = {
  async findSessions({ role, userId, outletId, status, startDate, endDate, limit, offset }) {
    const conditions = [];
    const params = [];

    if (role === 'KASIR') {
      params.push(userId);
      conditions.push(
        `EXISTS (SELECT 1 FROM public.user_outlets uo WHERE uo.outlet_id = cs.outlet_id AND uo.user_id = $${params.length}::bigint)`
      );
    }

    if (outletId) {
      params.push(outletId);
      conditions.push(`cs.outlet_id = $${params.length}::bigint`);
    }

    if (status) {
      params.push(status);
      conditions.push(`cs.status = $${params.length}`);
    }

    if (startDate) {
      params.push(startDate);
      conditions.push(`(cs.opened_at AT TIME ZONE 'Asia/Jakarta')::date >= $${params.length}::date`);
    }

    if (endDate) {
      params.push(endDate);
      conditions.push(`(cs.opened_at AT TIME ZONE 'Asia/Jakarta')::date <= $${params.length}::date`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows: countRows } = await query(
      `SELECT COUNT(*)::int AS total
       FROM public.cash_sessions cs
       ${whereClause}`,
      params
    );
    const total = countRows[0]?.total ?? 0;

    const dataParams = [...params, limit, offset];
    const limitIdx = dataParams.length - 1;
    const offsetIdx = dataParams.length;

    const { rows } = await query(
      `SELECT ${SESSION_SELECT_FIELDS}
       ${SESSION_JOINS}
       ${whereClause}
       ORDER BY cs.opened_at DESC, cs.id DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      dataParams
    );

    return {
      rows: rows.map(mapSessionRow),
      total,
    };
  },

  async findSessionById(sessionId) {
    const { rows } = await query(
      `SELECT ${SESSION_SELECT_FIELDS}
       ${SESSION_JOINS}
       WHERE cs.id = $1::bigint
       LIMIT 1`,
      [sessionId]
    );
    return mapSessionRow(rows[0] ?? null);
  },

  async findOpenSessionByOutlet(outletId) {
    const { rows } = await query(
      `SELECT ${SESSION_SELECT_FIELDS}
       ${SESSION_JOINS}
       WHERE cs.outlet_id = $1::bigint
         AND cs.status = 'OPEN'
       LIMIT 1`,
      [outletId]
    );
    return mapSessionRow(rows[0] ?? null);
  },

  /**
   * Atomically verify outlet + active Admin Outlet (with FOR UPDATE lock order)
   * and open a new cash session for that outlet.
   */
  async openSessionAtomic({ outletId, user, openingCash, openingQris, openingNotes }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: outletRows } = await client.query(
        `SELECT id::text AS id, is_active AS "isActive"
         FROM public.outlets
         WHERE id = $1::bigint
         FOR SHARE`,
        [outletId]
      );
      if (outletRows.length === 0 || outletRows[0].isActive !== true) {
        throw new NotFoundError('Active outlet not found');
      }

      const { rows: adminRows } = await client.query(
        `SELECT uo.user_id::text AS "userId"
         FROM public.user_outlets uo
         JOIN public.users u ON u.id = uo.user_id
         JOIN public.roles r ON r.id = u.role_id
         WHERE uo.outlet_id = $1::bigint
           AND uo.is_outlet_admin = TRUE
           AND u.is_active = TRUE
           AND r.code = 'KASIR'
         FOR UPDATE OF uo, u`,
        [outletId]
      );

      if (adminRows.length !== 1) {
        throw new AppError(
          409,
          'OUTLET_ADMIN_NOT_READY',
          'Outlet must have exactly one active Admin Outlet before opening a cash session'
        );
      }

      if (user.role !== 'KASIR' || adminRows[0].userId !== String(user.id)) {
        throw new ForbiddenError('Only the active Admin Outlet for this outlet may open a cash session');
      }

      const { rows: inserted } = await client.query(
        `INSERT INTO public.cash_sessions
           (outlet_id, opened_by, opening_cash, opening_qris, opening_notes, status)
         VALUES ($1::bigint, $2::bigint, $3::numeric(15,2), $4::numeric(15,2), $5, 'OPEN')
         RETURNING id::text AS id`,
        [outletId, String(user.id), openingCash, openingQris, openingNotes ?? null]
      );

      await client.query('COMMIT');
      return this.findSessionById(inserted[0].id);
    } catch (err) {
      await client.query('ROLLBACK');
      if (err && err.code === '23505') {
        throw new ConflictError('An open cash session already exists for this outlet');
      }
      throw err;
    } finally {
      client.release();
    }
  },

  /**
   * Atomically lock the OPEN session, compute exact PostgreSQL NUMERIC system balances
   * from COMPLETED transactions scoped to this cash_session_id and outlet_id,
   * compute discrepancies, and close the session.
   */
  async closeSessionAtomic({ sessionId, closedBy, actualCash, actualQris, closingNotes, authorizeFn }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: lockedRows } = await client.query(
        `SELECT
           id::text AS id,
           outlet_id::text AS "outletId",
           opening_cash::text AS "openingCashExact",
           opening_qris::text AS "openingQrisExact",
           status
         FROM public.cash_sessions
         WHERE id = $1::bigint
         FOR UPDATE`,
        [sessionId]
      );

      if (lockedRows.length === 0) {
        throw new NotFoundError('Cash session not found');
      }

      const session = lockedRows[0];
      if (authorizeFn) {
        await authorizeFn(session.outletId);
      }

      if (session.status !== 'OPEN') {
        throw new ConflictError('Cash session is already closed');
      }

      const { rows: calcRows } = await client.query(
        `WITH ledger AS (
           SELECT
             COALESCE(SUM(CASE WHEN a.account_type = 'CASH' AND at.movement_type = 'IN'  THEN at.amount ELSE 0 END), 0)::numeric(15,2) AS cash_in,
             COALESCE(SUM(CASE WHEN a.account_type = 'CASH' AND at.movement_type = 'OUT' THEN at.amount ELSE 0 END), 0)::numeric(15,2) AS cash_out,
             COALESCE(SUM(CASE WHEN a.account_type = 'QRIS' AND at.movement_type = 'IN'  THEN at.amount ELSE 0 END), 0)::numeric(15,2) AS qris_in,
             COALESCE(SUM(CASE WHEN a.account_type = 'QRIS' AND at.movement_type = 'OUT' THEN at.amount ELSE 0 END), 0)::numeric(15,2) AS qris_out
           FROM public.account_transactions at
           JOIN public.transactions t ON t.id = at.transaction_id
           JOIN public.accounts a ON a.id = at.account_id
           WHERE t.cash_session_id = $1::bigint
             AND t.outlet_id = $2::bigint
             AND t.status = 'COMPLETED'
             AND a.account_type IN ('CASH', 'QRIS')
         ),
         computed AS (
           SELECT
             cash_in,
             cash_out,
             qris_in,
             qris_out,
             ($3::numeric(15,2) + cash_in - cash_out)::numeric(15,2) AS system_cash,
             ($4::numeric(15,2) + qris_in - qris_out)::numeric(15,2) AS system_qris
           FROM ledger
         )
         SELECT
           cash_in::text AS "cashInExact",
           cash_out::text AS "cashOutExact",
           qris_in::text AS "qrisInExact",
           qris_out::text AS "qrisOutExact",
           system_cash::text AS "systemCashExact",
           system_qris::text AS "systemQrisExact",
           ($5::numeric(15,2) - system_cash)::numeric(15,2)::text AS "cashDiscrepancyExact",
           ($6::numeric(15,2) - system_qris)::numeric(15,2)::text AS "qrisDiscrepancyExact"
         FROM computed`,
        [
          sessionId,
          session.outletId,
          session.openingCashExact,
          session.openingQrisExact,
          actualCash,
          actualQris,
        ]
      );

      const calc = calcRows[0];

      const { rows: draftRows } = await client.query(
        `SELECT
           id::text AS id,
           transaction_number AS "transactionNumber",
           gross_amount::text AS "grossAmountExact",
           transaction_date AS "transactionDate"
         FROM public.transactions
         WHERE cash_session_id = $1::bigint
           AND outlet_id = $2::bigint
           AND status = 'DRAFT'
         ORDER BY id ASC`,
        [sessionId, session.outletId]
      );

      await client.query(
        `UPDATE public.cash_sessions
         SET closed_by = $2::bigint,
             system_cash = $3::numeric(15,2),
             system_qris = $4::numeric(15,2),
             actual_cash = $5::numeric(15,2),
             actual_qris = $6::numeric(15,2),
             cash_discrepancy = $7::numeric(15,2),
             qris_discrepancy = $8::numeric(15,2),
             closing_notes = $9,
             status = 'CLOSED',
             closed_at = NOW()
         WHERE id = $1::bigint AND status = 'OPEN'`,
        [
          sessionId,
          String(closedBy),
          calc.systemCashExact,
          calc.systemQrisExact,
          actualCash,
          actualQris,
          calc.cashDiscrepancyExact,
          calc.qrisDiscrepancyExact,
          closingNotes ?? null,
        ]
      );

      await client.query('COMMIT');
      const closedSession = await this.findSessionById(sessionId);

      return {
        session: closedSession,
        reconciliation: {
          openingCashExact: session.openingCashExact,
          openingQrisExact: session.openingQrisExact,
          cashInExact: calc.cashInExact,
          cashOutExact: calc.cashOutExact,
          qrisInExact: calc.qrisInExact,
          qrisOutExact: calc.qrisOutExact,
          systemCashExact: calc.systemCashExact,
          systemQrisExact: calc.systemQrisExact,
          actualCashExact: actualCash,
          actualQrisExact: actualQris,
          cashDiscrepancyExact: calc.cashDiscrepancyExact,
          qrisDiscrepancyExact: calc.qrisDiscrepancyExact,
        },
        warnings: {
          unpaidDraftsCount: draftRows.length,
          unpaidDrafts: draftRows,
        },
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
};
