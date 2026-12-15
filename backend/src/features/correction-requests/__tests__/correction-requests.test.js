import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/auth.middleware.js';
import { ConflictError, NotFoundError } from '../../../shared/errors.js';

const TEST_SECRET = 'test-jwt-secret-minimum-16-chars';

function makeToken(role = 'KASIR', id = '10', outletIds = ['1']) {
  return signAccessToken(
    {
      id,
      name: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir Outlet',
      email: role === 'ADMIN_PUSAT' ? 'pusat@kiyaku.id' : 'kasir@kiyaku.id',
      role,
      roleName: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir',
      outlets: outletIds.map((oid) => ({ id: oid })),
    },
    { jwtSecret: TEST_SECRET }
  );
}

function makeAccessOpts() {
  const assignments = new Map([
    ['10:1', { isOutletAdmin: false }],
    ['11:1', { isOutletAdmin: true }],
  ]);
  return {
    findAssignment: async (userId, outletId) => assignments.get(`${userId}:${outletId}`) ?? null,
  };
}

function createInMemoryCorrectionRepo() {
  const txMap = new Map([
    ['100', { id: '100', outletId: '1', status: 'COMPLETED', typeCode: 'SALE' }],
    ['101', { id: '101', outletId: '1', status: 'DRAFT', typeCode: 'SALE' }],
    ['102', { id: '102', outletId: '2', status: 'COMPLETED', typeCode: 'SALE' }],
  ]);
  const requests = [];
  let nextId = 1;

  return {
    async findCorrectionRequests({ role, outletId, status, limit = 20, offset = 0 }) {
      let filtered = [...requests];
      if (role !== 'ADMIN_PUSAT') {
        filtered = filtered.filter((r) => r.outletId === '1');
      }
      if (outletId) filtered = filtered.filter((r) => r.outletId === String(outletId));
      if (status) filtered = filtered.filter((r) => r.status === status);
      return { rows: filtered.slice(offset, offset + limit), total: filtered.length };
    },

    async findCorrectionRequestById(requestId) {
      return requests.find((r) => r.id === String(requestId)) ?? null;
    },

    async createCorrectionRequest({ originalTransactionId, requestedBy, reason, proposedPayload }, authorizeFn) {
      const tx = txMap.get(String(originalTransactionId));
      if (!tx) throw new NotFoundError('Original transaction not found');
      if (authorizeFn) await authorizeFn(tx.outletId);
      if (tx.status !== 'COMPLETED') {
        throw new ConflictError('Only COMPLETED transactions can be submitted for correction');
      }
      if (requests.some((r) => r.originalTransactionId === tx.id && r.status === 'PENDING')) {
        throw new ConflictError('Transaction already has a PENDING correction request');
      }

      const row = {
        id: String(nextId++),
        originalTransactionId: tx.id,
        outletId: tx.outletId,
        requestedBy: String(requestedBy),
        reviewedBy: null,
        reason,
        proposedPayload,
        status: 'PENDING',
        reviewNotes: null,
        reversalTransactionId: null,
        replacementTransactionId: null,
        auditLogs: [{ action: 'CORRECTION_REQUESTED', reason }],
      };
      requests.push(row);
      return row;
    },

    async approveCorrectionRequestAtomic(requestId, { reviewedBy, reviewNotes }) {
      const row = requests.find((r) => r.id === String(requestId));
      if (!row) throw new NotFoundError('Correction request not found');
      if (row.status !== 'PENDING') {
        throw new ConflictError('Only PENDING correction requests can be approved');
      }
      row.status = 'EXECUTED';
      row.reviewedBy = String(reviewedBy);
      row.reviewNotes = reviewNotes ?? null;
      row.reversalTransactionId = '900';
      row.replacementTransactionId = '901';
      row.auditLogs.push({ action: 'CORRECTION_EXECUTED', reason: row.reason });
      return row;
    },

    async rejectCorrectionRequestAtomic(requestId, { reviewedBy, reviewNotes }) {
      const row = requests.find((r) => r.id === String(requestId));
      if (!row) throw new NotFoundError('Correction request not found');
      if (row.status !== 'PENDING') {
        throw new ConflictError('Only PENDING correction requests can be rejected');
      }
      row.status = 'REJECTED';
      row.reviewedBy = String(reviewedBy);
      row.reviewNotes = reviewNotes;
      row.auditLogs.push({ action: 'CORRECTION_REJECTED', reason: reviewNotes });
      return row;
    },
  };
}

const sampleSalePayload = {
  reason: 'Salah input jumlah item dimsum',
  proposedPayload: {
    transactionType: 'SALE',
    salesChannelId: '1',
    items: [{ productId: '101', quantity: '2' }],
    paymentMethodId: '1',
    accountId: '1',
  },
};

describe('Phase 5.17: Correction & Reversal Workflow API', () => {
  it('1. regular KASIR (non-admin outlet) cannot submit correction request (403)', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      correctionRequestsDeps: { repo: createInMemoryCorrectionRepo(), accessOpts: makeAccessOpts() },
      transactionsDeps: { accessOpts: makeAccessOpts() },
    });

    const res = await request(app)
      .post('/api/v1/transactions/100/correction-requests')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send(sampleSalePayload);
    expect(res.status).toBe(403);
  });

  it('2. Admin Outlet (is_outlet_admin = TRUE) submits correction request for COMPLETED transaction', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      correctionRequestsDeps: { repo: createInMemoryCorrectionRepo(), accessOpts: makeAccessOpts() },
      transactionsDeps: { accessOpts: makeAccessOpts() },
    });

    const res = await request(app)
      .post('/api/v1/transactions/100/correction-requests')
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`)
      .send(sampleSalePayload);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('PENDING');
    expect(res.body.data.auditLogs[0].action).toBe('CORRECTION_REQUESTED');
  });

  it('3. rejects correction request for DRAFT transaction and duplicate PENDING request (409)', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      correctionRequestsDeps: { repo: createInMemoryCorrectionRepo(), accessOpts: makeAccessOpts() },
      transactionsDeps: { accessOpts: makeAccessOpts() },
    });

    const draftRes = await request(app)
      .post('/api/v1/transactions/101/correction-requests')
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`)
      .send(sampleSalePayload);
    expect(draftRes.status).toBe(409);

    await request(app)
      .post('/api/v1/transactions/100/correction-requests')
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`)
      .send(sampleSalePayload);

    const dupRes = await request(app)
      .post('/api/v1/transactions/100/correction-requests')
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`)
      .send(sampleSalePayload);
    expect(dupRes.status).toBe(409);
  });

  it('4. KASIR and Admin Outlet cannot approve or reject correction requests (403)', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      correctionRequestsDeps: { repo: createInMemoryCorrectionRepo(), accessOpts: makeAccessOpts() },
      transactionsDeps: { accessOpts: makeAccessOpts() },
    });

    const approveRes = await request(app)
      .post('/api/v1/correction-requests/1/approve')
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`)
      .send({});
    expect(approveRes.status).toBe(403);

    const rejectRes = await request(app)
      .post('/api/v1/correction-requests/1/reject')
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`)
      .send({ reviewNotes: 'Cannot reject' });
    expect(rejectRes.status).toBe(403);
  });

  it('5. ADMIN_PUSAT approves request -> EXECUTED with reversal & replacement IDs, and blocks double approval (409)', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      correctionRequestsDeps: { repo: createInMemoryCorrectionRepo(), accessOpts: makeAccessOpts() },
      transactionsDeps: { accessOpts: makeAccessOpts() },
    });

    const created = await request(app)
      .post('/api/v1/transactions/100/correction-requests')
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`)
      .send(sampleSalePayload);
    const reqId = created.body.data.id;

    const approveRes = await request(app)
      .post(`/api/v1/correction-requests/${reqId}/approve`)
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1', ['1'])}`)
      .send({ reviewNotes: 'Disetujui' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('EXECUTED');
    expect(approveRes.body.data.reversalTransactionId).toBe('900');
    expect(approveRes.body.data.replacementTransactionId).toBe('901');

    const secondApprove = await request(app)
      .post(`/api/v1/correction-requests/${reqId}/approve`)
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1', ['1'])}`)
      .send({ reviewNotes: 'Double' });
    expect(secondApprove.status).toBe(409);
  });

  it('6. ADMIN_PUSAT rejects request -> REJECTED with reviewNotes and blocks subsequent approval', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      correctionRequestsDeps: { repo: createInMemoryCorrectionRepo(), accessOpts: makeAccessOpts() },
      transactionsDeps: { accessOpts: makeAccessOpts() },
    });

    const created = await request(app)
      .post('/api/v1/transactions/100/correction-requests')
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`)
      .send(sampleSalePayload);
    const reqId = created.body.data.id;

    const rejectRes = await request(app)
      .post(`/api/v1/correction-requests/${reqId}/reject`)
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1', ['1'])}`)
      .send({ reviewNotes: 'Bukti tidak valid' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.status).toBe('REJECTED');
    expect(rejectRes.body.data.reviewNotes).toBe('Bukti tidak valid');

    const approveAfterReject = await request(app)
      .post(`/api/v1/correction-requests/${reqId}/approve`)
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1', ['1'])}`)
      .send({});
    expect(approveAfterReject.status).toBe(409);
  });

  it('7. list and getById enforce outlet scoping for KASIR', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      correctionRequestsDeps: { repo: createInMemoryCorrectionRepo(), accessOpts: makeAccessOpts() },
      transactionsDeps: { accessOpts: makeAccessOpts() },
    });

    const created = await request(app)
      .post('/api/v1/transactions/100/correction-requests')
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`)
      .send(sampleSalePayload);

    const listRes = await request(app)
      .get('/api/v1/correction-requests')
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);

    const forbiddenList = await request(app)
      .get('/api/v1/correction-requests?outletId=2')
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`);
    expect(forbiddenList.status).toBe(403);

    const detailRes = await request(app)
      .get(`/api/v1/correction-requests/${created.body.data.id}`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`);
    expect(detailRes.status).toBe(200);
  });
});
