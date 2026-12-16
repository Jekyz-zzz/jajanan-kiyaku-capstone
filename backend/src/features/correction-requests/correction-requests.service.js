import { NotFoundError } from '../../shared/errors.js';
import { assertOutletAccess } from '../../shared/outlet-access.js';
import { correctionRequestsRepository } from './correction-requests.repository.js';

export async function submitCorrectionRequest(
  transactionId,
  payload,
  user,
  repo = correctionRequestsRepository,
  accessOpts = {}
) {
  const authorizeFn = (outletId) =>
    assertOutletAccess(user, outletId, { ...accessOpts, requireOutletAdmin: true });

  return repo.createCorrectionRequest(
    {
      originalTransactionId: transactionId,
      requestedBy: user.id ?? user.sub,
      reason: payload.reason,
      proposedPayload: payload.proposedPayload,
    },
    authorizeFn
  );
}

export async function listCorrectionRequests(
  filters,
  user,
  repo = correctionRequestsRepository,
  accessOpts = {}
) {
  if (filters.outletId) {
    await assertOutletAccess(user, filters.outletId, accessOpts);
  }

  const result = await repo.findCorrectionRequests({
    role: user.role,
    userId: user.id ?? user.sub,
    outletId: filters.outletId,
    status: filters.status,
    originalTransactionId: filters.originalTransactionId,
    limit: filters.limit,
    offset: filters.offset,
  });

  return {
    items: result.rows,
    pagination: {
      total: result.total,
      limit: filters.limit,
      offset: filters.offset,
    },
  };
}

export async function getCorrectionRequestById(
  requestId,
  user,
  repo = correctionRequestsRepository,
  accessOpts = {}
) {
  const row = await repo.findCorrectionRequestById(requestId);
  if (!row) {
    throw new NotFoundError('Correction request not found');
  }

  await assertOutletAccess(user, row.outletId, accessOpts);
  return row;
}

export async function approveCorrectionRequest(
  requestId,
  payload,
  user,
  repo = correctionRequestsRepository
) {
  return repo.approveCorrectionRequestAtomic(requestId, {
    reviewedBy: user.id ?? user.sub,
    reviewNotes: payload.reviewNotes,
    replacementCashSessionId: payload.replacementCashSessionId,
  });
}

export async function rejectCorrectionRequest(
  requestId,
  payload,
  user,
  repo = correctionRequestsRepository
) {
  return repo.rejectCorrectionRequestAtomic(requestId, {
    reviewedBy: user.id ?? user.sub,
    reviewNotes: payload.reviewNotes,
  });
}
