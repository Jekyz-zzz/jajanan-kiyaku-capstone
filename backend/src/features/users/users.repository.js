import { pool, query } from '../../shared/db.js';

function mapUserRow(row) {
  return {
    id: row.id,
    roleId: row.roleId,
    roleCode: row.roleCode,
    roleName: row.roleName,
    name: row.name,
    email: row.email,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const usersRepository = {
  async findUsers({ role, isActive, outletId, search, limit, offset }) {
    const conditions = [];
    const params = [];

    if (role) {
      params.push(role);
      conditions.push(`r.code = $${params.length}`);
    }
    if (typeof isActive === 'boolean') {
      params.push(isActive);
      conditions.push(`u.is_active = $${params.length}`);
    }
    if (outletId) {
      params.push(outletId);
      conditions.push(
        `EXISTS (SELECT 1 FROM public.user_outlets uo WHERE uo.user_id = u.id AND uo.outlet_id = $${params.length}::bigint)`
      );
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u.name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows: countRows } = await query(
      `SELECT COUNT(*)::int AS total
       FROM public.users u
       JOIN public.roles r ON r.id = u.role_id
       ${whereClause}`,
      params
    );
    const total = countRows[0]?.total ?? 0;

    const dataParams = [...params, limit, offset];
    const limitIdx = dataParams.length - 1;
    const offsetIdx = dataParams.length;

    const { rows } = await query(
      `SELECT
         u.id::text AS id,
         u.role_id::text AS "roleId",
         r.code AS "roleCode",
         r.name AS "roleName",
         u.name,
         u.email,
         u.is_active AS "isActive",
         u.created_at AS "createdAt",
         u.updated_at AS "updatedAt"
       FROM public.users u
       JOIN public.roles r ON r.id = u.role_id
       ${whereClause}
       ORDER BY u.id ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      dataParams
    );

    const userIds = rows.map((r) => r.id);
    const outletsByUser = await this.findOutletsForUserIds(userIds);

    return {
      rows: rows.map((row) => ({
        ...mapUserRow(row),
        outlets: outletsByUser.get(row.id) ?? [],
      })),
      total,
    };
  },

  async findOutletsForUserIds(userIds) {
    const map = new Map();
    if (!userIds || userIds.length === 0) return map;

    const { rows } = await query(
      `SELECT
         uo.user_id::text AS "userId",
         o.id::text AS id,
         o.code,
         o.name,
         o.outlet_type AS "outletType",
         o.is_active AS "isActive",
         uo.is_outlet_admin AS "isOutletAdmin"
       FROM public.user_outlets uo
       JOIN public.outlets o ON o.id = uo.outlet_id
       WHERE uo.user_id = ANY($1::bigint[])
       ORDER BY o.id ASC`,
      [userIds]
    );

    for (const row of rows) {
      if (!map.has(row.userId)) map.set(row.userId, []);
      map.get(row.userId).push({
        id: row.id,
        code: row.code,
        name: row.name,
        outletType: row.outletType,
        isActive: row.isActive,
        isOutletAdmin: row.isOutletAdmin,
      });
    }
    return map;
  },

  async findUserById(userId) {
    const { rows } = await query(
      `SELECT
         u.id::text AS id,
         u.role_id::text AS "roleId",
         r.code AS "roleCode",
         r.name AS "roleName",
         u.name,
         u.email,
         u.is_active AS "isActive",
         u.created_at AS "createdAt",
         u.updated_at AS "updatedAt"
       FROM public.users u
       JOIN public.roles r ON r.id = u.role_id
       WHERE u.id = $1::bigint
       LIMIT 1`,
      [userId]
    );
    if (!rows[0]) return null;
    const outletsMap = await this.findOutletsForUserIds([rows[0].id]);
    return {
      ...mapUserRow(rows[0]),
      outlets: outletsMap.get(rows[0].id) ?? [],
    };
  },

  async findRoleByCode(roleCode) {
    const { rows } = await query(
      `SELECT id::text AS id, code, name
       FROM public.roles
       WHERE code = $1
       LIMIT 1`,
      [roleCode]
    );
    return rows[0] ?? null;
  },

  async findActiveOutletsByIds(outletIds) {
    if (!outletIds || outletIds.length === 0) return [];
    const { rows } = await query(
      `SELECT id::text AS id, code, name, outlet_type AS "outletType", is_active AS "isActive"
       FROM public.outlets
       WHERE id = ANY($1::bigint[])
         AND is_active = TRUE`,
      [outletIds]
    );
    return rows;
  },

  async findOutletAdminForOutlet(outletId, client = null) {
    const exec = client ? client.query.bind(client) : query;
    const { rows } = await exec(
      `SELECT uo.user_id::text AS "userId"
       FROM public.user_outlets uo
       WHERE uo.outlet_id = $1::bigint
         AND uo.is_outlet_admin = TRUE
       LIMIT 1`,
      [outletId]
    );
    return rows[0] ?? null;
  },

  async createUserWithOutlets({ roleId, name, email, passwordHash, isActive, outlets }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: userRows } = await client.query(
        `INSERT INTO public.users (role_id, name, email, password_hash, is_active)
         VALUES ($1::bigint, $2, $3, $4, $5)
         RETURNING id::text AS id`,
        [roleId, name, email, passwordHash, isActive]
      );
      const userId = userRows[0].id;

      for (const item of outlets) {
        await client.query(
          `INSERT INTO public.user_outlets (user_id, outlet_id, is_outlet_admin)
           VALUES ($1::bigint, $2::bigint, $3)`,
          [userId, item.outletId, Boolean(item.isOutletAdmin)]
        );
      }

      await client.query('COMMIT');
      return this.findUserById(userId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  async updateUserStatus(userId, isActive) {
    await query(
      `UPDATE public.users
       SET is_active = $2, updated_at = NOW()
       WHERE id = $1::bigint`,
      [userId, isActive]
    );
    return this.findUserById(userId);
  },

  async upsertUserOutlet({ userId, outletId, isOutletAdmin }) {
    await query(
      `INSERT INTO public.user_outlets (user_id, outlet_id, is_outlet_admin)
       VALUES ($1::bigint, $2::bigint, $3)
       ON CONFLICT (user_id, outlet_id)
       DO UPDATE SET is_outlet_admin = EXCLUDED.is_outlet_admin`,
      [userId, outletId, Boolean(isOutletAdmin)]
    );
    return this.findUserById(userId);
  },

  async updateUserOutletAdmin({ userId, outletId, isOutletAdmin }) {
    const { rowCount } = await query(
      `UPDATE public.user_outlets
       SET is_outlet_admin = $3
       WHERE user_id = $1::bigint AND outlet_id = $2::bigint`,
      [userId, outletId, Boolean(isOutletAdmin)]
    );
    if (rowCount === 0) return null;
    return this.findUserById(userId);
  },

  async removeUserOutlet({ userId, outletId }) {
    const { rowCount } = await query(
      `DELETE FROM public.user_outlets
       WHERE user_id = $1::bigint AND outlet_id = $2::bigint`,
      [userId, outletId]
    );
    return rowCount > 0;
  },
};
