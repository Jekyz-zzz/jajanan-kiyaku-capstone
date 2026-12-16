import { query } from '../../shared/db.js';

export const outletsRepository = {
  /**
   * List outlets, scoped by user_outlets when role is KASIR.
   * @param {{ role: string, userId: string, isActive?: boolean, outletType?: string }} params
   */
  async findOutlets({ role, userId, isActive, outletType }) {
    const joins = [];
    const conditions = [];
    const params = [];

    if (role !== 'ADMIN_PUSAT') {
      params.push(String(userId));
      joins.push(`INNER JOIN public.user_outlets uo ON uo.outlet_id = o.id AND uo.user_id = $${params.length}::bigint`);
    }

    if (typeof isActive === 'boolean') {
      params.push(isActive);
      conditions.push(`o.is_active = $${params.length}`);
    }

    if (outletType) {
      params.push(outletType);
      conditions.push(`o.outlet_type = $${params.length}`);
    }

    const joinClause = joins.join(' ');
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows } = await query(
      `SELECT
         o.id::text AS id,
         o.code,
         o.name,
         o.outlet_type AS "outletType",
         o.address,
         o.is_active AS "isActive"
       FROM public.outlets o
       ${joinClause}
       ${whereClause}
       ORDER BY o.id ASC`,
      params
    );

    return rows;
  },

  /**
   * Fetch a single outlet by ID, scoped by user_outlets when role is KASIR.
   * Returns null if not found or not assigned to KASIR.
   * @param {{ outletId: string, role: string, userId: string }} params
   */
  async findOutletById({ outletId, role, userId }) {
    const joins = [];
    const params = [String(outletId)];

    if (role !== 'ADMIN_PUSAT') {
      params.push(String(userId));
      joins.push(`INNER JOIN public.user_outlets uo ON uo.outlet_id = o.id AND uo.user_id = $${params.length}::bigint`);
    }

    const { rows } = await query(
      `SELECT
         o.id::text AS id,
         o.code,
         o.name,
         o.outlet_type AS "outletType",
         o.address,
         o.is_active AS "isActive"
       FROM public.outlets o
       ${joins.join(' ')}
       WHERE o.id = $1::bigint
       LIMIT 1`,
      params
    );

    return rows[0] ?? null;
  },

  async countActiveOutlets() {
    const { rows } = await query(
      `SELECT COUNT(*)::int AS total FROM public.outlets WHERE is_active = TRUE`
    );
    return rows[0]?.total ?? 0;
  },

  async createOutlet({ code, name, outletType, address, isActive = true }) {
    const { rows } = await query(
      `INSERT INTO public.outlets (code, name, outlet_type, address, is_active)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING
         id::text AS id,
         code,
         name,
         outlet_type AS "outletType",
         address,
         is_active AS "isActive"`,
      [code, name, outletType, address ?? null, Boolean(isActive)]
    );
    return rows[0];
  },

  async updateOutlet(outletId, fields) {
    const sets = [];
    const params = [];

    if (fields.code !== undefined) {
      params.push(fields.code);
      sets.push(`code = $${params.length}`);
    }
    if (fields.name !== undefined) {
      params.push(fields.name);
      sets.push(`name = $${params.length}`);
    }
    if (fields.outletType !== undefined) {
      params.push(fields.outletType);
      sets.push(`outlet_type = $${params.length}`);
    }
    if (fields.address !== undefined) {
      params.push(fields.address);
      sets.push(`address = $${params.length}`);
    }
    if (fields.isActive !== undefined) {
      params.push(Boolean(fields.isActive));
      sets.push(`is_active = $${params.length}`);
    }

    sets.push('updated_at = NOW()');
    params.push(String(outletId));

    const { rows } = await query(
      `UPDATE public.outlets
       SET ${sets.join(', ')}
       WHERE id = $${params.length}::bigint
       RETURNING
         id::text AS id,
         code,
         name,
         outlet_type AS "outletType",
         address,
         is_active AS "isActive"`,
      params
    );
    return rows[0] ?? null;
  },

  async getOutletUsageCounts(outletId) {
    const { rows } = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM public.transactions WHERE outlet_id = $1::bigint) AS "transactionCount",
         (SELECT COUNT(*)::int FROM public.cash_sessions WHERE outlet_id = $1::bigint) AS "cashSessionCount",
         (SELECT COUNT(*)::int FROM public.user_outlets WHERE outlet_id = $1::bigint) AS "userAssignmentCount",
         (SELECT COUNT(*)::int FROM public.outlet_products WHERE outlet_id = $1::bigint) AS "outletProductCount"`,
      [String(outletId)]
    );
    return (
      rows[0] ?? {
        transactionCount: 0,
        cashSessionCount: 0,
        userAssignmentCount: 0,
        outletProductCount: 0,
      }
    );
  },

  async deleteOutlet(outletId) {
    const { rowCount } = await query(
      `DELETE FROM public.outlets WHERE id = $1::bigint`,
      [String(outletId)]
    );
    return rowCount > 0;
  },
};
