import { query } from './db.js';
import { AppError, ForbiddenError, UnauthorizedError, ValidationError } from './errors.js';

const BIGINT_ID_REGEX = /^[1-9]\d*$/;

/**
 * Default PostgreSQL lookup for an active KASIR outlet assignment.
 * @param {string} userId
 * @param {string} outletId
 */
export async function findActiveKasirOutletAssignment(userId, outletId) {
  const { rows } = await query(
    `SELECT
       uo.id::text AS id,
       uo.user_id::text AS "userId",
       uo.outlet_id::text AS "outletId",
       uo.is_outlet_admin AS "isOutletAdmin"
     FROM public.user_outlets uo
     JOIN public.users u ON u.id = uo.user_id
     JOIN public.roles r ON r.id = u.role_id
     JOIN public.outlets o ON o.id = uo.outlet_id
     WHERE uo.user_id = $1::bigint
       AND uo.outlet_id = $2::bigint
       AND u.is_active = TRUE
       AND r.code = 'KASIR'
       AND o.is_active = TRUE
     LIMIT 1`,
    [String(userId), String(outletId)]
  );
  return rows[0] ?? null;
}

/**
 * Verify that the authenticated user is allowed to access targetOutletId.
 * ADMIN_PUSAT has central access; KASIR is scoped to active user_outlets assignments.
 * @param {{ id?: string, role?: string } | undefined} user
 * @param {string | number | bigint} outletId
 * @param {{ requireOutletAdmin?: boolean, findAssignment?: Function }} [options]
 */
export async function assertOutletAccess(user, outletId, options = {}) {
  if (!user || !user.id || !user.role) {
    throw new UnauthorizedError('Authentication required');
  }

  const normalizedOutletId = String(outletId ?? '').trim();
  if (!BIGINT_ID_REGEX.test(normalizedOutletId)) {
    throw new ValidationError('Invalid outlet id');
  }

  if (user.role === 'ADMIN_PUSAT') {
    return { allowed: true, isOutletAdmin: false };
  }

  if (user.role !== 'KASIR') {
    throw new ForbiddenError('Insufficient permissions');
  }

  const findAssignment = options.findAssignment || findActiveKasirOutletAssignment;
  const assignment = await findAssignment(String(user.id), normalizedOutletId);
  if (!assignment) {
    throw new ForbiddenError('Outlet is outside user assignment');
  }

  if (options.requireOutletAdmin && assignment.isOutletAdmin !== true) {
    throw new ForbiddenError('Outlet admin responsibility required');
  }

  return { allowed: true, isOutletAdmin: Boolean(assignment.isOutletAdmin) };
}

/**
 * Verify that an outlet has exactly one active Admin Outlet (KASIR + is_outlet_admin + active user).
 * Throws 409 OUTLET_ADMIN_NOT_READY when the outlet is not ready for cash session operations.
 * @param {string | number | bigint} outletId
 * @param {Function} [queryFn]
 */
export async function assertOutletHasActiveAdmin(outletId, queryFn = query) {
  const normalizedOutletId = String(outletId ?? '').trim();
  if (!BIGINT_ID_REGEX.test(normalizedOutletId)) {
    throw new ValidationError('Invalid outlet id');
  }

  const { rows } = await queryFn(
    `SELECT uo.user_id::text AS "userId"
     FROM public.user_outlets uo
     JOIN public.users u ON u.id = uo.user_id
     JOIN public.roles r ON r.id = u.role_id
     JOIN public.outlets o ON o.id = uo.outlet_id
     WHERE uo.outlet_id = $1::bigint
       AND uo.is_outlet_admin = TRUE
       AND u.is_active = TRUE
       AND r.code = 'KASIR'
       AND o.is_active = TRUE`,
    [normalizedOutletId]
  );

  if (rows.length !== 1) {
    throw new AppError(
      409,
      'OUTLET_ADMIN_NOT_READY',
      'Outlet must have exactly one active Admin Outlet before opening a cash session'
    );
  }

  return rows[0];
}
