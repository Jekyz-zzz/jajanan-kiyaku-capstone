import bcrypt from 'bcryptjs';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { usersRepository } from './users.repository.js';

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash: _omitted, ...safe } = user;
  return safe;
}

function isPgUniqueViolation(err) {
  return Boolean(err && err.code === '23505');
}

export async function listUsers(filters, repo = usersRepository) {
  const { rows, total } = await repo.findUsers(filters);
  return {
    items: rows.map(sanitizeUser),
    pagination: {
      total,
      limit: filters.limit,
      offset: filters.offset,
    },
  };
}

export async function getUserDetail(userId, repo = usersRepository) {
  const user = await repo.findUserById(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  return sanitizeUser(user);
}

export async function createUserAccount(payload, repo = usersRepository) {
  const seenOutletIds = new Set();
  for (const item of payload.outlets) {
    if (seenOutletIds.has(item.outletId)) {
      throw new ValidationError('Duplicate outletId in outlets list');
    }
    seenOutletIds.add(item.outletId);

    if (item.isOutletAdmin && payload.roleCode !== 'KASIR') {
      throw new ValidationError('Admin Outlet must use role KASIR');
    }
    if (item.isOutletAdmin && payload.isActive !== true) {
      throw new ConflictError('Cannot assign Admin Outlet to an inactive user');
    }
  }

  const role = await repo.findRoleByCode(payload.roleCode);
  if (!role) {
    throw new ValidationError(`Role ${payload.roleCode} not found`);
  }

  const outletIds = [...seenOutletIds];
  if (outletIds.length > 0) {
    const validOutlets = await repo.findActiveOutletsByIds(outletIds);
    if (validOutlets.length !== outletIds.length) {
      throw new ValidationError('One or more outlets are invalid or inactive');
    }

    for (const item of payload.outlets) {
      if (item.isOutletAdmin) {
        const existingAdmin = await repo.findOutletAdminForOutlet(item.outletId);
        if (existingAdmin) {
          throw new ConflictError('Outlet already has an active Admin Outlet');
        }
      }
    }
  }

  const passwordHash = await bcrypt.hash(payload.password, 10);

  try {
    const created = await repo.createUserWithOutlets({
      roleId: role.id,
      name: payload.name,
      email: payload.email.toLowerCase(),
      passwordHash,
      isActive: payload.isActive,
      outlets: payload.outlets,
    });
    return sanitizeUser(created);
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      const constraint = String(err.constraint || '');
      if (constraint.includes('uq_user_outlets_one_admin_per_outlet')) {
        throw new ConflictError('Outlet already has an active Admin Outlet');
      }
      throw new ConflictError('Email is already registered');
    }
    throw err;
  }
}

export async function updateUserStatus(userId, isActive, repo = usersRepository) {
  const user = await repo.findUserById(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }

  if (isActive === false) {
    const holdsOutletAdmin = (user.outlets || []).some((o) => o.isOutletAdmin === true);
    if (holdsOutletAdmin) {
      throw new ConflictError(
        'Cannot deactivate user who is currently assigned as Admin Outlet; replace or unset Admin Outlet first'
      );
    }
  }

  const updated = await repo.updateUserStatus(userId, isActive);
  return sanitizeUser(updated);
}

export async function assignOutletToUser(userId, { outletId, isOutletAdmin }, repo = usersRepository) {
  const user = await repo.findUserById(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const validOutlets = await repo.findActiveOutletsByIds([outletId]);
  if (validOutlets.length === 0) {
    throw new ValidationError('Outlet is invalid or inactive');
  }

  if (isOutletAdmin) {
    if (user.roleCode !== 'KASIR') {
      throw new ValidationError('Admin Outlet must use role KASIR');
    }
    if (user.isActive !== true) {
      throw new ConflictError('Cannot assign Admin Outlet to an inactive user');
    }
    const existingAdmin = await repo.findOutletAdminForOutlet(outletId);
    if (existingAdmin && existingAdmin.userId !== String(userId)) {
      throw new ConflictError('Outlet already has an active Admin Outlet');
    }
  }

  try {
    const updated = await repo.upsertUserOutlet({ userId, outletId, isOutletAdmin });
    return sanitizeUser(updated);
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new ConflictError('Outlet already has an active Admin Outlet');
    }
    throw err;
  }
}

export async function setOutletAdminFlag(userId, outletId, isOutletAdmin, repo = usersRepository) {
  const user = await repo.findUserById(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const assignment = (user.outlets || []).find((o) => o.id === String(outletId));
  if (!assignment) {
    throw new NotFoundError('User outlet assignment not found');
  }

  if (isOutletAdmin) {
    if (user.roleCode !== 'KASIR') {
      throw new ValidationError('Admin Outlet must use role KASIR');
    }
    if (user.isActive !== true) {
      throw new ConflictError('Cannot assign Admin Outlet to an inactive user');
    }
    const existingAdmin = await repo.findOutletAdminForOutlet(outletId);
    if (existingAdmin && existingAdmin.userId !== String(userId)) {
      throw new ConflictError('Outlet already has an active Admin Outlet');
    }
  }

  try {
    const updated = await repo.updateUserOutletAdmin({ userId, outletId, isOutletAdmin });
    if (!updated) {
      throw new NotFoundError('User outlet assignment not found');
    }
    return sanitizeUser(updated);
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new ConflictError('Outlet already has an active Admin Outlet');
    }
    throw err;
  }
}

export async function removeUserOutletAssignment(userId, outletId, repo = usersRepository) {
  const user = await repo.findUserById(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const assignment = (user.outlets || []).find((o) => o.id === String(outletId));
  if (!assignment) {
    throw new NotFoundError('User outlet assignment not found');
  }

  if (assignment.isOutletAdmin === true) {
    throw new ConflictError(
      'Cannot remove Admin Outlet assignment directly; unset or replace Admin Outlet first'
    );
  }

  await repo.removeUserOutlet({ userId, outletId });
  return getUserDetail(userId, repo);
}
