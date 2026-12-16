import { ConflictError, NotFoundError } from '../../shared/errors.js';
import { outletsRepository } from './outlets.repository.js';

function mapOutlet(row) {
  return {
    id: String(row.id),
    code: row.code,
    name: row.name,
    outletType: row.outletType,
    address: row.address ?? null,
    isActive: Boolean(row.isActive),
  };
}

function generateOutletCode(name) {
  const base = String(name)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  const suffix = String(Date.now()).slice(-6);
  return `${base || 'OUTLET'}_${suffix}`;
}

/**
 * List outlets accessible to the authenticated user.
 * @param {{ role: string, id: string }} user
 * @param {{ isActive?: boolean, outletType?: string }} filters
 * @param {typeof outletsRepository} [repo]
 */
export async function listOutlets(user, filters, repo = outletsRepository) {
  const rows =
    (await repo.findOutlets({
      role: user.role,
      userId: String(user.id),
      isActive: filters.isActive,
      outletType: filters.outletType,
    })) || [];

  return rows.map(mapOutlet);
}

/**
 * Get outlet detail if it exists and is accessible to the authenticated user.
 * Uses a consistent 404 NotFoundError for both missing and unauthorized outlets to avoid leaking IDs.
 * @param {string} outletId
 * @param {{ role: string, id: string }} user
 * @param {typeof outletsRepository} [repo]
 */
export async function getOutletById(outletId, user, repo = outletsRepository) {
  const row = await repo.findOutletById({
    outletId: String(outletId),
    role: user.role,
    userId: String(user.id),
  });

  if (!row) {
    throw new NotFoundError('Outlet not found');
  }

  return mapOutlet(row);
}

export async function createOutlet(payload, repo = outletsRepository) {
  const code = (payload.code || generateOutletCode(payload.name)).toUpperCase();
  try {
    const created = await repo.createOutlet({
      code,
      name: payload.name,
      outletType: payload.outletType ?? 'BRANCH',
      address: payload.address ?? null,
      isActive: payload.isActive ?? true,
    });
    return mapOutlet(created);
  } catch (err) {
    if (err?.code === '23505') {
      throw new ConflictError('Outlet code already exists');
    }
    throw err;
  }
}

export async function updateOutlet(outletId, payload, repo = outletsRepository) {
  const existing = await repo.findOutletById({
    outletId: String(outletId),
    role: 'ADMIN_PUSAT',
    userId: '0',
  });
  if (!existing) {
    throw new NotFoundError('Outlet not found');
  }

  if (payload.isActive === false && existing.isActive) {
    const activeCount = await repo.countActiveOutlets();
    if (activeCount <= 1) {
      throw new ConflictError('At least one active outlet is required');
    }
  }

  try {
    const updated = await repo.updateOutlet(String(outletId), {
      ...payload,
      code: payload.code ? payload.code.toUpperCase() : undefined,
    });
    if (!updated) {
      throw new NotFoundError('Outlet not found');
    }
    return mapOutlet(updated);
  } catch (err) {
    if (err?.code === '23505') {
      throw new ConflictError('Outlet code already exists');
    }
    throw err;
  }
}

export async function updateOutletStatus(outletId, isActive, repo = outletsRepository) {
  return updateOutlet(outletId, { isActive }, repo);
}

export async function deleteOutlet(outletId, repo = outletsRepository) {
  const existing = await repo.findOutletById({
    outletId: String(outletId),
    role: 'ADMIN_PUSAT',
    userId: '0',
  });
  if (!existing) {
    throw new NotFoundError('Outlet not found');
  }

  const usage = await repo.getOutletUsageCounts(String(outletId));
  if (
    usage.transactionCount > 0 ||
    usage.cashSessionCount > 0 ||
    usage.userAssignmentCount > 0 ||
    usage.outletProductCount > 0
  ) {
    throw new ConflictError(
      'Outlet cannot be deleted because it is referenced by transactions, cash sessions, user assignments, or products. Deactivate it instead.'
    );
  }

  if (existing.isActive) {
    const activeCount = await repo.countActiveOutlets();
    if (activeCount <= 1) {
      throw new ConflictError('At least one active outlet is required');
    }
  }

  try {
    const deleted = await repo.deleteOutlet(String(outletId));
    if (!deleted) {
      throw new NotFoundError('Outlet not found');
    }
    return { deleted: true, id: String(outletId) };
  } catch (err) {
    if (err?.code === '23503') {
      throw new ConflictError('Outlet is referenced by other records and cannot be deleted');
    }
    throw err;
  }
}
