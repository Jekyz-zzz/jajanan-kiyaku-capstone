import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/auth.middleware.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../shared/errors.js';
import { transactionsRepository } from '../transactions.repository.js';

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

function makeAccessOpts({ assignments = new Map([['10:1', { isOutletAdmin: false }]]) } = {}) {
  return {
    findAssignment: async (userId, outletId) => assignments.get(`${userId}:${outletId}`) ?? null,
  };
}

function createInMemoryTransactionsRepo() {
  const transactions = [];
  let nextId = 100;

  const openSessions = new Map([
    ['50', { id: '50', outletId: '1', status: 'OPEN' }],
  ]);

  const outletProducts = new Set(['1:101', '1:102']);
  const offlinePrices = new Map([
    ['101', '12000.00'],
    ['102', '15000.00'],
  ]);
  const shopeePrices = new Map([
    ['101', '15000.00'],
  ]);

  function computeTotal(subtotal, shippingFee) {
    return (Number(subtotal) + Number(shippingFee)).toFixed(2);
  }

  return {
    transactions,
    sanitizeTransactionForRole: transactionsRepository.sanitizeTransactionForRole,

    async findTransactions({ role, userId, outletId, transactionType, status, limit = 20, offset = 0 }) {
      let filtered = [...transactions];
      if (role === 'KASIR') {
        filtered = filtered.filter((t) => t.outletId === '1' || t.createdBy === String(userId));
      }
      if (outletId) filtered = filtered.filter((t) => t.outletId === String(outletId));
      if (transactionType) filtered = filtered.filter((t) => t.transactionTypeCode === transactionType);
      if (status) filtered = filtered.filter((t) => t.status === status);
      return {
        rows: filtered.slice(offset, offset + limit),
        total: filtered.length,
      };
    },

    async findTransactionById(transactionId) {
      return transactions.find((t) => t.id === String(transactionId)) ?? null;
    },

    async createSaleDraft({
      outletId,
      cashSessionId,
      salesChannelId,
      items,
      shippingFee,
      shippingSubsidy,
      platformFee,
      notes,
      transactionDate,
      createdBy,
    }) {
      const session = openSessions.get(String(cashSessionId));
      if (!session || session.outletId !== String(outletId) || session.status !== 'OPEN') {
        throw new ConflictError('An OPEN cash session for this outlet is required');
      }

      const resolvedItems = items.map((item, idx) => {
        if (!outletProducts.has(`${outletId}:${item.productId}`)) {
          throw new ValidationError(`Product ${item.productId} is not available at outlet ${outletId}`);
        }
        const unitPrice =
          salesChannelId === '5'
            ? shopeePrices.get(item.productId) ?? offlinePrices.get(item.productId)
            : offlinePrices.get(item.productId);
        const subtotal = (Number(unitPrice) * Number(item.quantity)).toFixed(2);
        return {
          id: String(1000 + idx),
          productId: item.productId,
          productName: `Product ${item.productId}`,
          quantity: item.quantity,
          unitPrice: Number(unitPrice),
          unitPriceExact: unitPrice,
          baseHppSnapshot: 5000,
          baseHppSnapshotExact: '5000.00',
          hppSnapshot: 5000,
          hppSnapshotExact: '5000.00',
          packagingHppSnapshot: 1000,
          packagingHppSnapshotExact: '1000.00',
          operationalHppSnapshot: 500,
          operationalHppSnapshotExact: '500.00',
          finalHppSnapshot: 6500,
          finalHppSnapshotExact: '6500.00',
          subtotal: Number(subtotal),
          subtotalExact: subtotal,
          customComponents: [],
        };
      });

      const subtotalExact = resolvedItems.reduce((acc, it) => acc + Number(it.subtotalExact), 0).toFixed(2);
      const totalExact = computeTotal(subtotalExact, shippingFee);
      const id = String(++nextId);
      const tx = {
        id,
        transactionNumber: `SALE-${id}`,
        outletId: String(outletId),
        cashSessionId: String(cashSessionId),
        transactionTypeCode: 'SALE',
        salesChannelId: String(salesChannelId),
        salesChannelCode: salesChannelId === '4' ? 'WHATSAPP' : salesChannelId === '5' ? 'SHOPEEFOOD' : 'OFFLINE',
        status: 'DRAFT',
        subtotal: Number(subtotalExact),
        subtotalExact,
        shippingFee: Number(shippingFee),
        shippingFeeExact: shippingFee,
        shippingSubsidy: Number(shippingSubsidy),
        shippingSubsidyExact: shippingSubsidy,
        platformFee: Number(platformFee),
        platformFeeExact: platformFee,
        totalAmount: Number(totalExact),
        totalAmountExact: totalExact,
        notes: notes ?? null,
        transactionDate: transactionDate ?? '2026-12-15T10:00:00.000Z',
        createdBy: String(createdBy),
        items: resolvedItems,
        payment: null,
        accountTransactions: [],
      };
      transactions.push(tx);
      return tx;
    },

    async updateSaleDraft(transactionId, payload, updatedBy, authorizeFn) {
      const tx = transactions.find((t) => t.id === String(transactionId));
      if (!tx || tx.transactionTypeCode !== 'SALE') {
        throw new NotFoundError('Sale transaction not found');
      }
      if (authorizeFn) await authorizeFn(tx.outletId);
      if (tx.status !== 'DRAFT') {
        throw new ConflictError('Only DRAFT transactions can be updated');
      }
      if (payload.notes !== undefined) tx.notes = payload.notes;
      if (payload.shippingFee !== undefined) {
        tx.shippingFee = Number(payload.shippingFee);
        tx.shippingFeeExact = payload.shippingFee;
        tx.totalAmountExact = computeTotal(tx.subtotalExact, tx.shippingFeeExact);
        tx.totalAmount = Number(tx.totalAmountExact);
      }
      tx.updatedBy = String(updatedBy);
      return tx;
    },

    async completeSaleAtomic(transactionId, { paymentMethodId, accountId, platformFee, notes }, userId, authorizeFn) {
      const tx = transactions.find((t) => t.id === String(transactionId));
      if (!tx || tx.transactionTypeCode !== 'SALE') {
        throw new NotFoundError('Sale transaction not found');
      }
      if (authorizeFn) await authorizeFn(tx.outletId);
      if (tx.status !== 'DRAFT') {
        throw new ConflictError('Only DRAFT transactions can be completed');
      }

      const effectivePlatformFee = platformFee ?? tx.platformFeeExact;
      const adminFee = paymentMethodId === '3' ? Number((Number(tx.totalAmountExact) * 0.007).toFixed(2)) : 0;
      const net = Number(tx.totalAmountExact) - Number(effectivePlatformFee) - adminFee;
      if (net < 0) {
        throw new ValidationError('Net settlement amount cannot be negative');
      }

      tx.platformFeeExact = effectivePlatformFee;
      tx.platformFee = Number(effectivePlatformFee);
      if (notes !== undefined) tx.notes = notes;
      tx.status = 'COMPLETED';
      tx.updatedBy = String(userId);
      tx.payment = {
        id: String(++nextId),
        paymentMethodId: String(paymentMethodId),
        accountId: String(accountId),
        grossAmount: Number(tx.totalAmountExact),
        grossAmountExact: tx.totalAmountExact,
        adminFee,
        adminFeeExact: adminFee.toFixed(2),
        netAmount: Number(net.toFixed(2)),
        netAmountExact: net.toFixed(2),
      };
      tx.accountTransactions = [
        {
          id: String(++nextId),
          accountId: String(accountId),
          direction: 'IN',
          amount: Number(net.toFixed(2)),
          amountExact: net.toFixed(2),
        },
      ];
      return tx;
    },

    async createExpenseDraft({
      outletId,
      cashSessionId,
      expenseCategoryId,
      fundingSource,
      sourceAccountId,
      amount,
      notes,
      fundingSourceLabel,
      externalReference,
      transactionDate,
      createdBy,
    }) {
      if (cashSessionId) {
        const session = openSessions.get(String(cashSessionId));
        if (!session || session.outletId !== String(outletId) || session.status !== 'OPEN') {
          throw new ConflictError('cashSessionId must reference an OPEN cash session for this outlet');
        }
      }
      const id = String(++nextId);
      const tx = {
        id,
        transactionNumber: `EXP-${id}`,
        outletId: String(outletId),
        cashSessionId: cashSessionId ? String(cashSessionId) : null,
        transactionTypeCode: 'EXPENSE',
        expenseCategoryId: String(expenseCategoryId),
        fundingSource,
        sourceAccountId: sourceAccountId ? String(sourceAccountId) : null,
        fundingSourceLabel: fundingSourceLabel ?? null,
        externalReference: externalReference ?? null,
        status: 'DRAFT',
        subtotal: Number(amount),
        subtotalExact: amount,
        totalAmount: Number(amount),
        totalAmountExact: amount,
        notes: notes ?? null,
        transactionDate: transactionDate ?? '2026-12-15T10:00:00.000Z',
        createdBy: String(createdBy),
        items: [],
        payment: null,
        accountTransactions: [],
      };
      transactions.push(tx);
      return tx;
    },

    async updateExpenseDraft(transactionId, payload, updatedBy, authorizeFn) {
      const tx = transactions.find((t) => t.id === String(transactionId));
      if (!tx || tx.transactionTypeCode !== 'EXPENSE') {
        throw new NotFoundError('Expense transaction not found');
      }
      if (authorizeFn) await authorizeFn(tx.outletId);
      if (tx.status !== 'DRAFT') {
        throw new ConflictError('Only DRAFT expenses can be updated');
      }
      if (payload.amount !== undefined) {
        tx.totalAmount = Number(payload.amount);
        tx.totalAmountExact = payload.amount;
      }
      if (payload.notes !== undefined) tx.notes = payload.notes;
      tx.updatedBy = String(updatedBy);
      return tx;
    },

    async completeExpenseAtomic(transactionId, userId, authorizeFn) {
      const tx = transactions.find((t) => t.id === String(transactionId));
      if (!tx || tx.transactionTypeCode !== 'EXPENSE') {
        throw new NotFoundError('Expense transaction not found');
      }
      if (authorizeFn) await authorizeFn(tx.outletId);
      if (tx.status !== 'DRAFT') {
        throw new ConflictError('Only DRAFT expenses can be completed');
      }
      tx.status = 'COMPLETED';
      tx.updatedBy = String(userId);
      if (tx.fundingSource === 'INTERNAL') {
        tx.accountTransactions = [
          {
            id: String(++nextId),
            accountId: tx.sourceAccountId,
            direction: 'OUT',
            amount: tx.totalAmount,
            amountExact: tx.totalAmountExact,
          },
        ];
      }
      return tx;
    },

    async cancelDraftAtomic(transactionId, expectedTypeCode, userId, authorizeFn) {
      const tx = transactions.find((t) => t.id === String(transactionId));
      if (!tx || tx.transactionTypeCode !== expectedTypeCode) {
        throw new NotFoundError('Transaction not found');
      }
      if (authorizeFn) await authorizeFn(tx.outletId);
      if (tx.status !== 'DRAFT') {
        throw new ConflictError('Only DRAFT transactions can be cancelled');
      }
      tx.status = 'CANCELLED';
      tx.updatedBy = String(userId);
      return tx;
    },
  };
}

describe('Transactions, POS & Expenses API (Phase 5.16)', () => {
  it('1. rejects unauthenticated access to transactions and expenses with 401', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo: createInMemoryTransactionsRepo(), accessOpts: makeAccessOpts() },
    });

    const txRes = await request(app).get('/api/v1/transactions');
    const expRes = await request(app).get('/api/v1/expenses');
    expect(txRes.status).toBe(401);
    expect(expRes.status).toBe(401);
  });

  it('2. rejects prototype role owner with 401', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo: createInMemoryTransactionsRepo(), accessOpts: makeAccessOpts() },
    });

    const res = await request(app)
      .get('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('owner', '10', ['1'])}`);
    expect(res.status).toBe(401);
  });

  it('3. KASIR creates SALE DRAFT with string BIGINTs & exact money, and HPP fields are stripped', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo: createInMemoryTransactionsRepo(), accessOpts: makeAccessOpts() },
    });

    const res = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '50',
        salesChannelId: '1',
        items: [{ productId: '101', quantity: '2' }],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('DRAFT');
    expect(typeof res.body.data.id).toBe('string');
    expect(res.body.data.totalAmountExact).toBe('24000.00');
    expect(res.body.data.items[0].hppSnapshot).toBeUndefined();
    expect(res.body.data.items[0].hppSnapshotExact).toBeUndefined();
    expect(res.body.data.items[0].baseHppSnapshot).toBeUndefined();
    expect(res.body.data.items[0].baseHppSnapshotExact).toBeUndefined();
    expect(res.body.data.items[0].packagingHppSnapshotExact).toBeUndefined();
    expect(res.body.data.items[0].operationalHppSnapshotExact).toBeUndefined();
    expect(res.body.data.items[0].finalHppSnapshotExact).toBeUndefined();
  });

  it('4. ADMIN_PUSAT receives hppSnapshot and baseHppSnapshot on SALE items', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo: createInMemoryTransactionsRepo(), accessOpts: makeAccessOpts() },
    });

    const res = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '50',
        salesChannelId: '1',
        items: [{ productId: '101', quantity: '1' }],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.items[0].hppSnapshotExact).toBe('5000.00');
    expect(res.body.data.items[0].baseHppSnapshotExact).toBe('5000.00');
    expect(res.body.data.items[0].packagingHppSnapshotExact).toBe('1000.00');
    expect(res.body.data.items[0].operationalHppSnapshotExact).toBe('500.00');
    expect(res.body.data.items[0].finalHppSnapshotExact).toBe('6500.00');
  });

  it('5. KASIR cannot create SALE for an unassigned outlet (403)', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo: createInMemoryTransactionsRepo(), accessOpts: makeAccessOpts() },
    });

    const res = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '2',
        cashSessionId: '50',
        salesChannelId: '1',
        items: [{ productId: '101', quantity: '1' }],
      });

    expect(res.status).toBe(403);
  });

  it('6. rejects invalid SALE payload (empty items / invalid BIGINT) with 400', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo: createInMemoryTransactionsRepo(), accessOpts: makeAccessOpts() },
    });

    const res = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: 'abc',
        cashSessionId: '50',
        salesChannelId: '1',
        items: [],
      });

    expect(res.status).toBe(400);
  });

  it('7. rejects SALE creation when cash session is not OPEN for outlet (409)', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo: createInMemoryTransactionsRepo(), accessOpts: makeAccessOpts() },
    });

    const res = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '999',
        salesChannelId: '1',
        items: [{ productId: '101', quantity: '1' }],
      });

    expect(res.status).toBe(409);
  });

  it('8. rejects SALE item when product is unavailable at outlet (400)', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo: createInMemoryTransactionsRepo(), accessOpts: makeAccessOpts() },
    });

    const res = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '50',
        salesChannelId: '1',
        items: [{ productId: '999', quantity: '1' }],
      });

    expect(res.status).toBe(400);
  });

  it('9. WHATSAPP SALE separates shippingFee and shippingSubsidy using OFFLINE price', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo: createInMemoryTransactionsRepo(), accessOpts: makeAccessOpts() },
    });

    const res = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '50',
        salesChannelId: '4',
        items: [{ productId: '101', quantity: '2' }],
        shippingFee: '10000.00',
        shippingSubsidy: '5000.00',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.subtotalExact).toBe('24000.00');
    expect(res.body.data.shippingFeeExact).toBe('10000.00');
    expect(res.body.data.shippingSubsidyExact).toBe('5000.00');
    expect(res.body.data.totalAmountExact).toBe('34000.00');
  });

  it('10. PATCH /api/v1/transactions/:id updates DRAFT SALE and rejects COMPLETED SALE', async () => {
    const repo = createInMemoryTransactionsRepo();
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo, accessOpts: makeAccessOpts() },
    });

    const created = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '50',
        salesChannelId: '1',
        items: [{ productId: '101', quantity: '1' }],
      });
    const txId = created.body.data.id;

    const patchRes = await request(app)
      .patch(`/api/v1/transactions/${txId}`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({ shippingFee: '5000.00', notes: 'Updated note' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.totalAmountExact).toBe('17000.00');
    expect(patchRes.body.data.notes).toBe('Updated note');

    await request(app)
      .post(`/api/v1/transactions/${txId}/complete`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({ paymentMethodId: '1', accountId: '1' });

    const patchCompleted = await request(app)
      .patch(`/api/v1/transactions/${txId}`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({ notes: 'Should fail' });
    expect(patchCompleted.status).toBe(409);
  });

  it('11. POST /api/v1/transactions/:id/complete posts payment + account_transactions and blocks double-complete', async () => {
    const repo = createInMemoryTransactionsRepo();
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo, accessOpts: makeAccessOpts() },
    });

    const created = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '50',
        salesChannelId: '5',
        items: [{ productId: '101', quantity: '2' }],
        platformFee: '3000.00',
      });
    const txId = created.body.data.id;

    const completeRes = await request(app)
      .post(`/api/v1/transactions/${txId}/complete`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({ paymentMethodId: '2', accountId: '2' });

    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('COMPLETED');
    expect(completeRes.body.data.payment.netAmountExact).toBe('27000.00');
    expect(completeRes.body.data.accountTransactions[0].direction).toBe('IN');
    expect(completeRes.body.data.accountTransactions[0].amountExact).toBe('27000.00');

    const secondComplete = await request(app)
      .post(`/api/v1/transactions/${txId}/complete`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({ paymentMethodId: '2', accountId: '2' });
    expect(secondComplete.status).toBe(409);
  });

  it('12. completeSale rejects negative net settlement amount (400)', async () => {
    const repo = createInMemoryTransactionsRepo();
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo, accessOpts: makeAccessOpts() },
    });

    const created = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '50',
        salesChannelId: '1',
        items: [{ productId: '101', quantity: '1' }],
      });

    const completeRes = await request(app)
      .post(`/api/v1/transactions/${created.body.data.id}/complete`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({ paymentMethodId: '1', accountId: '1', platformFee: '50000.00' });
    expect(completeRes.status).toBe(400);
  });

  it('13. cancel SALE requires ADMIN_PUSAT or Admin Outlet (is_outlet_admin = TRUE) and only works on DRAFT', async () => {
    const repo = createInMemoryTransactionsRepo();
    const assignments = new Map([
      ['10:1', { isOutletAdmin: false }],
      ['11:1', { isOutletAdmin: true }],
    ]);
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo, accessOpts: makeAccessOpts({ assignments }) },
    });

    const created = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '50',
        salesChannelId: '1',
        items: [{ productId: '101', quantity: '1' }],
      });
    const txId = created.body.data.id;

    const regularKasirCancel = await request(app)
      .post(`/api/v1/transactions/${txId}/cancel`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`);
    expect(regularKasirCancel.status).toBe(403);

    const adminOutletCancel = await request(app)
      .post(`/api/v1/transactions/${txId}/cancel`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`);
    expect(adminOutletCancel.status).toBe(200);
    expect(adminOutletCancel.body.data.status).toBe('CANCELLED');

    const cancelAgain = await request(app)
      .post(`/api/v1/transactions/${txId}/cancel`)
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1', ['1'])}`);
    expect(cancelAgain.status).toBe(409);
  });

  it('14. GET /api/v1/transactions scopes KASIR to assigned outlets and returns pagination', async () => {
    const repo = createInMemoryTransactionsRepo();
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo, accessOpts: makeAccessOpts() },
    });

    await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '50',
        salesChannelId: '1',
        items: [{ productId: '101', quantity: '1' }],
      });

    const listRes = await request(app)
      .get('/api/v1/transactions?outletId=1&limit=10&offset=0')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.pagination.total).toBe(1);

    const forbiddenList = await request(app)
      .get('/api/v1/transactions?outletId=2')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`);
    expect(forbiddenList.status).toBe(403);
  });

  it('15. POST /api/v1/expenses validates INTERNAL vs EXTERNAL sourceAccountId rules', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo: createInMemoryTransactionsRepo(), accessOpts: makeAccessOpts() },
    });

    const missingAccount = await request(app)
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        expenseCategoryId: '1',
        fundingSource: 'INTERNAL',
        amount: '25000.00',
      });
    expect(missingAccount.status).toBe(400);

    const unexpectedAccount = await request(app)
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        expenseCategoryId: '1',
        fundingSource: 'EXTERNAL',
        sourceAccountId: '1',
        amount: '25000.00',
      });
    expect(unexpectedAccount.status).toBe(400);
  });

  it('16. POST /api/v1/expenses creates INTERNAL and EXTERNAL DRAFT expenses without payments', async () => {
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo: createInMemoryTransactionsRepo(), accessOpts: makeAccessOpts() },
    });

    const internalRes = await request(app)
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '50',
        expenseCategoryId: '1',
        fundingSource: 'INTERNAL',
        sourceAccountId: '1',
        amount: '30000.00',
        notes: 'Beli es batu',
      });
    expect(internalRes.status).toBe(201);
    expect(internalRes.body.data.status).toBe('DRAFT');
    expect(internalRes.body.data.payment).toBeNull();

    const externalRes = await request(app)
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        expenseCategoryId: '2',
        fundingSource: 'EXTERNAL',
        amount: '45000.00',
        fundingSourceLabel: 'Owner pribadi',
        externalReference: 'NOTA-001',
      });
    expect(externalRes.status).toBe(201);
    expect(externalRes.body.data.fundingSource).toBe('EXTERNAL');
    expect(externalRes.body.data.payment).toBeNull();
  });

  it('17. PATCH /api/v1/expenses/:id updates DRAFT expense and rejects COMPLETED expense', async () => {
    const repo = createInMemoryTransactionsRepo();
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo, accessOpts: makeAccessOpts() },
    });

    const created = await request(app)
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        expenseCategoryId: '1',
        fundingSource: 'EXTERNAL',
        amount: '15000.00',
      });
    const expId = created.body.data.id;

    const patchRes = await request(app)
      .patch(`/api/v1/expenses/${expId}`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({ amount: '20000.00', notes: 'Updated expense' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.totalAmountExact).toBe('20000.00');

    await request(app)
      .post(`/api/v1/expenses/${expId}/complete`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`);

    const patchCompleted = await request(app)
      .patch(`/api/v1/expenses/${expId}`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({ notes: 'Should fail' });
    expect(patchCompleted.status).toBe(409);
  });

  it('18. POST /api/v1/expenses/:id/complete posts OUT ledger for INTERNAL and no ledger for EXTERNAL', async () => {
    const repo = createInMemoryTransactionsRepo();
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo, accessOpts: makeAccessOpts() },
    });

    const intCreated = await request(app)
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '50',
        expenseCategoryId: '1',
        fundingSource: 'INTERNAL',
        sourceAccountId: '1',
        amount: '30000.00',
      });
    const intDone = await request(app)
      .post(`/api/v1/expenses/${intCreated.body.data.id}/complete`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`);
    expect(intDone.status).toBe(200);
    expect(intDone.body.data.status).toBe('COMPLETED');
    expect(intDone.body.data.payment).toBeNull();
    expect(intDone.body.data.accountTransactions).toHaveLength(1);
    expect(intDone.body.data.accountTransactions[0].direction).toBe('OUT');

    const extCreated = await request(app)
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        expenseCategoryId: '1',
        fundingSource: 'EXTERNAL',
        amount: '50000.00',
      });
    const extDone = await request(app)
      .post(`/api/v1/expenses/${extCreated.body.data.id}/complete`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`);
    expect(extDone.status).toBe(200);
    expect(extDone.body.data.status).toBe('COMPLETED');
    expect(extDone.body.data.payment).toBeNull();
    expect(extDone.body.data.accountTransactions).toHaveLength(0);
  });

  it('19. POST /api/v1/expenses/:id/cancel requires ADMIN_PUSAT or Admin Outlet', async () => {
    const repo = createInMemoryTransactionsRepo();
    const assignments = new Map([
      ['10:1', { isOutletAdmin: false }],
      ['11:1', { isOutletAdmin: true }],
    ]);
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo, accessOpts: makeAccessOpts({ assignments }) },
    });

    const created = await request(app)
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        expenseCategoryId: '1',
        fundingSource: 'EXTERNAL',
        amount: '10000.00',
      });
    const expId = created.body.data.id;

    const regularCancel = await request(app)
      .post(`/api/v1/expenses/${expId}/cancel`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`);
    expect(regularCancel.status).toBe(403);

    const adminOutletCancel = await request(app)
      .post(`/api/v1/expenses/${expId}/cancel`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '11', ['1'])}`);
    expect(adminOutletCancel.status).toBe(200);
    expect(adminOutletCancel.body.data.status).toBe('CANCELLED');
  });
});

describe('Phase 5.29.5.3: Seblak Rp0 & Price Authority Server-Side Validation', () => {
  const CATALOG = new Map([
    ['25', { id: '25', name: 'Seblak', itemType: 'MENU', categoryId: '15', hppMethod: 'FIXED', isActive: true, isAvailable: true, priceExact: '0.00' }],
    ['48', { id: '48', name: 'Ceker', itemType: 'TOPPING', categoryId: '15', hppMethod: 'FIXED', isActive: true, isAvailable: true, priceExact: '2000.00' }],
    ['68', { id: '68', name: 'Add Kikil Sapi', itemType: 'TAMBAHAN', categoryId: '15', hppMethod: 'FIXED', isActive: true, isAvailable: true, priceExact: '3000.00' }],
    ['82', { id: '82', name: 'Udang Keju', itemType: 'MENU', categoryId: '72', hppMethod: 'FIXED', isActive: true, isAvailable: true, priceExact: '12000.00' }],
    ['901', { id: '901', name: 'Topping Nonaktif', itemType: 'TOPPING', categoryId: '15', hppMethod: 'FIXED', isActive: false, isAvailable: true, priceExact: '2000.00' }],
    ['902', { id: '902', name: 'Topping Tanpa Harga', itemType: 'TOPPING', categoryId: '15', hppMethod: 'FIXED', isActive: true, isAvailable: true, priceExact: null }],
    ['903', { id: '903', name: 'Topping Rp0', itemType: 'TOPPING', categoryId: '15', hppMethod: 'FIXED', isActive: true, isAvailable: true, priceExact: '0.00' }],
    ['904', { id: '904', name: 'Topping Outlet Lain', itemType: 'TOPPING', categoryId: '15', hppMethod: 'FIXED', isActive: true, isAvailable: false, priceExact: '2000.00' }],
    ['26', { id: '26', name: 'Extra Cabe', itemType: 'TAMBAHAN', categoryId: '15', hppMethod: 'FIXED', isActive: true, isAvailable: true, priceExact: null }],
  ]);

  function makePricingClient() {
    return {
      query: async (sql, params) => {
        if (/FROM public\.sales_channels/.test(sql)) {
          return { rows: [{ id: '1', code: 'OFFLINE', name: 'Penjualan Offline', isOnline: false, isActive: true }] };
        }
        if (/FROM public\.products p/.test(sql)) {
          const ids = params[2] || [];
          return { rows: ids.map((id) => CATALOG.get(String(id))).filter(Boolean) };
        }
        return { rows: [] };
      },
    };
  }

  it('rejects Seblak Rp0 without topping', async () => {
    await expect(
      transactionsRepository.resolveSalePricing(makePricingClient(), {
        outletId: '1',
        salesChannelId: '1',
        items: [{ productId: '25', quantity: '1.000', customComponentIds: [] }],
      })
    ).rejects.toThrow(ValidationError);
  });

  it('accepts Seblak Rp0 with valid active TOPPING and computes DB subtotal', async () => {
    const res = await transactionsRepository.resolveSalePricing(makePricingClient(), {
      outletId: '1',
      salesChannelId: '1',
      items: [
        { productId: '25', quantity: '1.000', customComponentIds: [] },
        { productId: '48', quantity: '1.000', customComponentIds: [] },
      ],
    });
    expect(res.itemsSubtotalCents).toBe(200000n);
    expect(res.resolvedItems[0].unitPriceExact).toBe('0.00');
    expect(res.resolvedItems[1].unitPriceExact).toBe('2000.00');
  });

  it('rejects Seblak Rp0 paired with TAMBAHAN, another MENU, inactive/unpriced/Rp0/other-outlet TOPPING', async () => {
    for (const badId of ['68', '82', '901', '902', '903', '904', '26']) {
      await expect(
        transactionsRepository.resolveSalePricing(makePricingClient(), {
          outletId: '1',
          salesChannelId: '1',
          items: [
            { productId: '25', quantity: '1.000', customComponentIds: [] },
            { productId: badId, quantity: '1.000', customComponentIds: [] },
          ],
        })
      ).rejects.toThrow(ValidationError);
    }
  });

  it('enforces aggregate quantity: rejects insufficient topping qty and accepts sufficient qty', async () => {
    // 2 Seblak with only 1 Ceker -> rejected
    await expect(
      transactionsRepository.resolveSalePricing(makePricingClient(), {
        outletId: '1',
        salesChannelId: '1',
        items: [
          { productId: '25', quantity: '2.000', customComponentIds: [] },
          { productId: '48', quantity: '1.000', customComponentIds: [] },
        ],
      })
    ).rejects.toThrow(ValidationError);

    // 2 Seblak with 2 Ceker -> accepted (4000.00)
    const twoQty = await transactionsRepository.resolveSalePricing(makePricingClient(), {
      outletId: '1',
      salesChannelId: '1',
      items: [
        { productId: '25', quantity: '2.000', customComponentIds: [] },
        { productId: '48', quantity: '2.000', customComponentIds: [] },
      ],
    });
    expect(twoQty.itemsSubtotalCents).toBe(400000n);

    // Multiple Seblak rows (1 + 1) with aggregate topping qty 2 -> accepted
    const multiRow = await transactionsRepository.resolveSalePricing(makePricingClient(), {
      outletId: '1',
      salesChannelId: '1',
      items: [
        { productId: '25', quantity: '1.000', customComponentIds: [] },
        { productId: '25', quantity: '1.000', customComponentIds: [] },
        { productId: '48', quantity: '2.000', customComponentIds: [] },
      ],
    });
    expect(multiRow.itemsSubtotalCents).toBe(400000n);
  });

  it('rejects client-supplied unitPrice/subtotal manipulation via strict CreateSaleSchema and preserves regular & standalone TOPPING SALE', async () => {
    const repo = createInMemoryTransactionsRepo();
    const app = createApp({
      authDeps: { jwtSecret: TEST_SECRET },
      transactionsDeps: { repo, accessOpts: makeAccessOpts() },
    });

    const tampered = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({
        outletId: '1',
        cashSessionId: '50',
        salesChannelId: '1',
        items: [{ productId: '101', quantity: 1, unitPrice: 0, subtotal: 0 }],
      });
    expect(tampered.status).toBe(400);
    expect(tampered.body.error.code).toBe('ERR_VAL_001');

    // Regular MENU and standalone TOPPING still pass resolveSalePricing
    const regular = await transactionsRepository.resolveSalePricing(makePricingClient(), {
      outletId: '1',
      salesChannelId: '1',
      items: [
        { productId: '82', quantity: '1.000', customComponentIds: [] },
        { productId: '48', quantity: '1.000', customComponentIds: [] },
      ],
    });
    expect(regular.itemsSubtotalCents).toBe(1400000n);
  });
});
