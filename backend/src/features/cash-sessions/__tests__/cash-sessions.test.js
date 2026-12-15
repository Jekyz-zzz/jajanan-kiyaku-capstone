import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/auth.middleware.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../../../shared/errors.js';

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

function createInMemoryCashSessionsRepo({
  outletAdmins = new Map([['1', '10']]),
  ledgerSummary = {
    cashInExact: '150000.00',
    cashOutExact: '30000.00',
    qrisInExact: '79440.00',
    qrisOutExact: '0.00',
  },
} = {}) {
  const sessions = [];
  let nextId = 1;

  return {
    sessions,
    async findSessions({ role, userId, outletId, status, limit = 20, offset = 0 }) {
      let filtered = [...sessions];
      if (role === 'KASIR') {
        filtered = filtered.filter((s) => s.outletId === '1' || userId === '10');
      }
      if (outletId) filtered = filtered.filter((s) => s.outletId === outletId);
      if (status) filtered = filtered.filter((s) => s.status === status);
      return { rows: filtered.slice(offset, offset + limit), total: filtered.length };
    },
    async findSessionById(sessionId) {
      return sessions.find((s) => s.id === String(sessionId)) ?? null;
    },
    async findOpenSessionByOutlet(outletId) {
      return sessions.find((s) => s.outletId === String(outletId) && s.status === 'OPEN') ?? null;
    },
    async openSessionAtomic({ outletId, user, openingCash, openingQris, openingNotes }) {
      const adminUserId = outletAdmins.get(String(outletId));
      if (!adminUserId) {
        throw new AppError(
          409,
          'OUTLET_ADMIN_NOT_READY',
          'Outlet must have exactly one active Admin Outlet before opening a cash session'
        );
      }
      if (user.role !== 'KASIR' || String(user.id) !== adminUserId) {
        throw new ForbiddenError('Only the active Admin Outlet for this outlet may open a cash session');
      }
      if (sessions.some((s) => s.outletId === String(outletId) && s.status === 'OPEN')) {
        throw new ConflictError('An open cash session already exists for this outlet');
      }
      const created = {
        id: String(nextId++),
        outletId: String(outletId),
        outletCode: outletId === '1' ? 'PUSAT' : 'CABANG',
        outletName: outletId === '1' ? 'Warung Pusat Rumah' : 'Cabang',
        openedBy: String(user.id),
        openedByName: user.name,
        closedBy: null,
        closedByName: null,
        openingCashExact: openingCash,
        openingQrisExact: openingQris,
        systemCashExact: null,
        systemQrisExact: null,
        actualCashExact: null,
        actualQrisExact: null,
        cashDiscrepancyExact: null,
        qrisDiscrepancyExact: null,
        openingNotes: openingNotes ?? null,
        closingNotes: null,
        status: 'OPEN',
        openedAt: '2026-12-15T01:00:00.000Z',
        closedAt: null,
      };
      sessions.push(created);
      return created;
    },
    async closeSessionAtomic({ sessionId, closedBy, actualCash, actualQris, closingNotes, authorizeFn }) {
      const session = sessions.find((s) => s.id === String(sessionId));
      if (!session) throw new NotFoundError('Cash session not found');
      if (authorizeFn) await authorizeFn(session.outletId);
      if (session.status !== 'OPEN') throw new ConflictError('Cash session is already closed');

      const sysCash = (
        (BigInt(Math.round(Number(session.openingCashExact) * 100)) +
          BigInt(Math.round(Number(ledgerSummary.cashInExact) * 100)) -
          BigInt(Math.round(Number(ledgerSummary.cashOutExact) * 100))) /
        100n
      ).toString() + '.00';
      const sysQris = (
        Number(session.openingQrisExact) +
        Number(ledgerSummary.qrisInExact) -
        Number(ledgerSummary.qrisOutExact)
      ).toFixed(2);

      const cashDisc = (Number(actualCash) - Number(sysCash)).toFixed(2);
      const qrisDisc = (Number(actualQris) - Number(sysQris)).toFixed(2);

      Object.assign(session, {
        closedBy: String(closedBy),
        systemCashExact: sysCash,
        systemQrisExact: sysQris,
        actualCashExact: actualCash,
        actualQrisExact: actualQris,
        cashDiscrepancyExact: cashDisc,
        qrisDiscrepancyExact: qrisDisc,
        closingNotes: closingNotes ?? null,
        status: 'CLOSED',
        closedAt: '2026-12-15T10:00:00.000Z',
      });

      return {
        session,
        reconciliation: {
          openingCashExact: session.openingCashExact,
          openingQrisExact: session.openingQrisExact,
          ...ledgerSummary,
          systemCashExact: sysCash,
          systemQrisExact: sysQris,
          actualCashExact: actualCash,
          actualQrisExact: actualQris,
          cashDiscrepancyExact: cashDisc,
          qrisDiscrepancyExact: qrisDisc,
        },
        warnings: { unpaidDraftsCount: 0, unpaidDrafts: [] },
      };
    },
  };
}

describe('Phase 5.15: Cash Session API (Unit Tests)', () => {
  const accessOpts = {
    findAssignment: async (userId, outletId) =>
      userId === '10' && outletId === '1' ? { userId, outletId, isOutletAdmin: true } : null,
  };

  it('allows active Admin Outlet to open and close cash session once with exact discrepancy', async () => {
    const repo = createInMemoryCashSessionsRepo();
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: TEST_SECRET },
      cashSessionsDeps: { repo, accessOpts },
    });
    const picToken = makeToken('KASIR', '10', ['1']);

    const openRes = await request(app)
      .post('/api/v1/cash-sessions')
      .set('Authorization', `Bearer ${picToken}`)
      .send({ outletId: '1', openingCash: '100000.00', openingQris: '0.00' });

    expect(openRes.status).toBe(201);
    expect(openRes.body.data.id).toBe('1');
    expect(openRes.body.data.status).toBe('OPEN');
    expect(openRes.body.data.openingCashExact).toBe('100000.00');

    // Duplicate open must fail 409
    const dupOpen = await request(app)
      .post('/api/v1/cash-sessions')
      .set('Authorization', `Bearer ${picToken}`)
      .send({ outletId: '1', openingCash: '50000.00' });
    expect(dupOpen.status).toBe(409);

    // System cash = 100000 + 150000 - 30000 = 220000.00; system qris = 79440.00
    const closeRes = await request(app)
      .post('/api/v1/cash-sessions/1/close')
      .set('Authorization', `Bearer ${picToken}`)
      .send({ actualCash: '215000.00', actualQris: '79440.00', closingNotes: 'Selisih 5rb' });

    expect(closeRes.status).toBe(200);
    expect(closeRes.body.data.session.status).toBe('CLOSED');
    expect(closeRes.body.data.reconciliation.systemCashExact).toBe('220000.00');
    expect(closeRes.body.data.reconciliation.cashDiscrepancyExact).toBe('-5000.00');
    expect(closeRes.body.data.reconciliation.qrisDiscrepancyExact).toBe('0.00');

    // Second close must fail 409
    const dupClose = await request(app)
      .post('/api/v1/cash-sessions/1/close')
      .set('Authorization', `Bearer ${picToken}`)
      .send({ actualCash: '215000.00', actualQris: '79440.00' });
    expect(dupClose.status).toBe(409);
  });

  it('blocks opening when outlet has no active Admin Outlet (409 OUTLET_ADMIN_NOT_READY) or non-admin KASIR (403)', async () => {
    const repo = createInMemoryCashSessionsRepo({ outletAdmins: new Map([['1', '10']]) });
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: TEST_SECRET },
      cashSessionsDeps: { repo, accessOpts },
    });

    const noAdminRes = await request(app)
      .post('/api/v1/cash-sessions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['2'])}`)
      .send({ outletId: '2', openingCash: 100000 });
    expect(noAdminRes.status).toBe(409);
    expect(noAdminRes.body.error.code).toBe('OUTLET_ADMIN_NOT_READY');

    const regularKasirRes = await request(app)
      .post('/api/v1/cash-sessions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '99', ['1'])}`)
      .send({ outletId: '1', openingCash: 100000 });
    expect(regularKasirRes.status).toBe(403);
    expect(regularKasirRes.body.error.code).toBe('ERR_AUTH_002');
  });

  it('validates negative amounts, enforces KASIR outlet scope, and allows ADMIN_PUSAT monitoring', async () => {
    const repo = createInMemoryCashSessionsRepo();
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: TEST_SECRET },
      cashSessionsDeps: { repo, accessOpts },
    });

    const negRes = await request(app)
      .post('/api/v1/cash-sessions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({ outletId: '1', openingCash: -100 });
    expect(negRes.status).toBe(400);

    // Open session on outlet 1
    await request(app)
      .post('/api/v1/cash-sessions')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({ outletId: '1', openingCash: 100000 });

    // Unassigned KASIR cannot read outlet 1 current session or session detail
    const unassignedCurrent = await request(app)
      .get('/api/v1/cash-sessions/current?outletId=1')
      .set('Authorization', `Bearer ${makeToken('KASIR', '99', ['2'])}`);
    expect(unassignedCurrent.status).toBe(403);

    const unassignedDetail = await request(app)
      .get('/api/v1/cash-sessions/1')
      .set('Authorization', `Bearer ${makeToken('KASIR', '99', ['2'])}`);
    expect(unassignedDetail.status).toBe(403);

    // ADMIN_PUSAT can monitor all sessions & get current
    const adminList = await request(app)
      .get('/api/v1/cash-sessions?outletId=1&status=OPEN')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1')}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.items).toHaveLength(1);
    expect(adminList.body.data.items[0].id).toBe('1');
  });
});
