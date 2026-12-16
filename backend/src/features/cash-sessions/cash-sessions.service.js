import { NotFoundError } from '../../shared/errors.js';
import { assertOutletAccess } from '../../shared/outlet-access.js';
import { cashSessionsRepository } from './cash-sessions.repository.js';

export async function listCashSessions(filters, user, repo = cashSessionsRepository, accessOpts = {}) {
  if (filters.outletId) {
    await assertOutletAccess(user, filters.outletId, accessOpts);
  }

  const { rows, total } = await repo.findSessions({
    role: user.role,
    userId: String(user.id),
    outletId: filters.outletId,
    status: filters.status,
    startDate: filters.startDate,
    endDate: filters.endDate,
    limit: filters.limit,
    offset: filters.offset,
  });

  return {
    items: rows,
    pagination: {
      total,
      limit: filters.limit,
      offset: filters.offset,
    },
  };
}

export async function getCashSessionById(sessionId, user, repo = cashSessionsRepository, accessOpts = {}) {
  const session = await repo.findSessionById(sessionId);
  if (!session) {
    throw new NotFoundError('Cash session not found');
  }
  await assertOutletAccess(user, session.outletId, accessOpts);
  return session;
}

export async function getCurrentCashSession(outletId, user, repo = cashSessionsRepository, accessOpts = {}) {
  await assertOutletAccess(user, outletId, accessOpts);
  return repo.findOpenSessionByOutlet(outletId);
}

export async function openCashSession(payload, user, repo = cashSessionsRepository) {
  return repo.openSessionAtomic({
    outletId: payload.outletId,
    user,
    openingCash: payload.openingCash,
    openingQris: payload.openingQris,
    openingNotes: payload.openingNotes,
  });
}

export async function closeCashSession(sessionId, payload, user, repo = cashSessionsRepository, accessOpts = {}) {
  return repo.closeSessionAtomic({
    sessionId,
    closedBy: String(user.id),
    actualCash: payload.actualCash,
    actualQris: payload.actualQris,
    closingNotes: payload.closingNotes,
    authorizeFn: async (outletId) => {
      await assertOutletAccess(user, outletId, accessOpts);
    },
  });
}
