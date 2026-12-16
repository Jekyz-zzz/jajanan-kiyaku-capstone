import { query } from '../../shared/db.js';

export const authRepository = {
  /**
   * Look up a user and role by email from PostgreSQL (BIGINT IDs serialized as strings).
   * @param {string} email
   */
  async findUserByEmail(email) {
    const { rows } = await query(
      `SELECT
         u.id::text AS id,
         u.role_id::text AS "roleId",
         u.name,
         u.email,
         u.password_hash AS "passwordHash",
         u.is_active AS "isActive",
         r.code AS "roleCode",
         r.name AS "roleName"
       FROM public.users u
       JOIN public.roles r ON r.id = u.role_id
       WHERE LOWER(u.email) = LOWER($1)
       LIMIT 1`,
      [email]
    );
    return rows[0] ?? null;
  },

  /**
   * Look up active assigned outlets for a user from user_outlets + outlets.
   * @param {string | number | bigint} userId
   */
  async findUserOutlets(userId) {
    const { rows } = await query(
      `SELECT
         o.id::text AS id,
         o.code,
         o.name,
         o.outlet_type AS "outletType"
       FROM public.user_outlets uo
       JOIN public.outlets o ON o.id = uo.outlet_id
       WHERE uo.user_id = $1::bigint
         AND o.is_active = TRUE
       ORDER BY o.id ASC`,
      [String(userId)]
    );
    return rows;
  },

  /**
   * Look up active status and role code for a user by ID.
   * @param {string | number | bigint} userId
   */
  async findUserAuthStatusById(userId) {
    const { rows } = await query(
      `SELECT
         u.id::text AS id,
         u.is_active AS "isActive",
         r.code AS "roleCode"
       FROM public.users u
       JOIN public.roles r ON r.id = u.role_id
       WHERE u.id = $1::bigint
       LIMIT 1`,
      [String(userId)]
    );
    return rows[0] ?? null;
  },
};
