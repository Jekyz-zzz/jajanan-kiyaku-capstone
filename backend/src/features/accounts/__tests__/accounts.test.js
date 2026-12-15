import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/auth.middleware.js';

const TEST_SECRET = 'test-jwt-secret-minimum-16-chars';

function makeToken(role = 'ADMIN_PUSAT', outletIds = ['1']) {
  return signAccessToken(
    {
      id: '9007199254740993',
      name: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir Outlet',
      email: role === 'ADMIN_PUSAT' ? 'pusat@kiyaku.id' : 'kasir@kiyaku.id',
      role,
      roleName: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir',
      outlets: outletIds.map((id) => ({ id })),
    },
    { jwtSecret: TEST_SECRET }
  );
}

function buildTestApp(repo) {
  return createApp({
    checkDb: async () => {},
    authDeps: { jwtSecret: TEST_SECRET },
    accountsDeps: { repo },
  });
}

describe('Phase 4 & 4.2: Accounts & Financial Read-Only API', () => {
  describe('GET /api/v1/accounts/balances', () => {
    it('returns active account balances with BIGINT IDs, exact string nominals, and QRIS net unchanged', async () => {
      const repo = {
        findAccountBalances: vi.fn().mockResolvedValue([
          {
            accountId: '1',
            accountCode: 'CASH',
            accountName: 'Kas Tunai',
            accountType: 'CASH',
            currentBalance: 250000,
            currentBalanceExact: '250000.00',
          },
          {
            accountId: '2',
            accountCode: 'BANK',
            accountName: 'Rekening Bank',
            accountType: 'BANK',
            currentBalance: 500000,
            currentBalanceExact: '500000.00',
          },
          {
            accountId: '9007199254740993',
            accountCode: 'QRIS',
            accountName: 'Saldo QRIS',
            accountType: 'QRIS',
            currentBalance: 49650,
            currentBalanceExact: '49650.00',
          },
        ]),
      };

      const app = buildTestApp(repo);
      const res = await request(app)
        .get('/api/v1/accounts/balances')
        .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        data: [
          {
            accountId: '1',
            accountCode: 'CASH',
            accountName: 'Kas Tunai',
            accountType: 'CASH',
            currentBalance: 250000,
            currentBalanceExact: '250000.00',
          },
          {
            accountId: '2',
            accountCode: 'BANK',
            accountName: 'Rekening Bank',
            accountType: 'BANK',
            currentBalance: 500000,
            currentBalanceExact: '500000.00',
          },
          {
            accountId: '9007199254740993',
            accountCode: 'QRIS',
            accountName: 'Saldo QRIS',
            accountType: 'QRIS',
            currentBalance: 49650,
            currentBalanceExact: '49650.00',
          },
        ],
      });
      expect(typeof res.body.data[2].accountId).toBe('string');
      expect(typeof res.body.data[2].currentBalanceExact).toBe('string');
      expect(res.body.data[2].currentBalance).toBe(49650);
    });

    it('preserves large NUMERIC(15,2) balance without precision loss in currentBalanceExact', async () => {
      const repo = {
        findAccountBalances: vi.fn().mockResolvedValue([
          {
            accountId: '2',
            accountCode: 'BANK',
            accountName: 'Rekening Bank',
            accountType: 'BANK',
            currentBalance: 9999999999999.99,
            currentBalanceExact: '9999999999999.99',
          },
        ]),
      };

      const app = buildTestApp(repo);
      const res = await request(app)
        .get('/api/v1/accounts/balances')
        .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

      expect(res.status).toBe(200);
      expect(res.body.data[0].currentBalanceExact).toBe('9999999999999.99');
      expect(typeof res.body.data[0].currentBalanceExact).toBe('string');
    });

    it('returns empty array when no accounts are returned', async () => {
      const repo = {
        findAccountBalances: vi.fn().mockResolvedValue([]),
      };

      const app = buildTestApp(repo);
      const res = await request(app)
        .get('/api/v1/accounts/balances')
        .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true, data: [] });
    });

    it('blocks KASIR (403 ERR_AUTH_002) and unauthenticated requests (401 ERR_AUTH_001)', async () => {
      const repo = { findAccountBalances: vi.fn() };
      const app = buildTestApp(repo);

      const unauth = await request(app).get('/api/v1/accounts/balances');
      expect(unauth.status).toBe(401);

      const kasir = await request(app)
        .get('/api/v1/accounts/balances')
        .set('Authorization', `Bearer ${makeToken('KASIR', ['2'])}`);
      expect(kasir.status).toBe(403);
      expect(kasir.body.error.code).toBe('ERR_AUTH_002');
      expect(repo.findAccountBalances).not.toHaveBeenCalled();
    });

    it('handles database error safely without leaking internals (500 ERR_SYS_001)', async () => {
      const repo = {
        findAccountBalances: vi.fn().mockRejectedValue(new Error('pg connection refused')),
      };

      const app = buildTestApp(repo);
      const res = await request(app)
        .get('/api/v1/accounts/balances')
        .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        success: false,
        error: {
          code: 'ERR_SYS_001',
          message: 'Internal server error',
        },
      });
    });
  });

  describe('GET /api/v1/accounts/:id/mutations', () => {
    it('returns paginated mutations with date filters, exact amount strings, and repository transactionStatus', async () => {
      const repo = {
        findAccountById: vi.fn().mockResolvedValue({
          id: '3',
          code: 'QRIS',
          name: 'Saldo QRIS',
          accountType: 'QRIS',
          isActive: true,
        }),
        findAccountMutations: vi.fn().mockResolvedValue({
          total: 2,
          rows: [
            {
              id: '9007199254740995',
              transactionId: '9007199254740994',
              accountId: '3',
              movementType: 'IN',
              amount: 49650,
              amountExact: '49650.00',
              createdBy: '1',
              createdAt: '2026-12-10T10:00:00.000Z',
              transactionNumber: 'TRX-20261210-001',
              transactionDate: '2026-12-10T10:00:00.000Z',
              transactionStatus: 'COMPLETED',
              notes: 'Penjualan QRIS net',
              transactionTypeCode: 'SALE',
              transactionTypeName: 'Penjualan',
              outletId: '1',
              outletName: 'Warung Jajanan Kiyaku',
            },
            {
              id: '9007199254740996',
              transactionId: '9007199254740997',
              accountId: '3',
              movementType: 'IN',
              amount: 9999999999999.99,
              amountExact: '9999999999999.99',
              createdBy: '1',
              createdAt: '2026-12-10T09:00:00.000Z',
              transactionNumber: 'TRX-20261210-000',
              transactionDate: '2026-12-10T09:00:00.000Z',
              transactionStatus: 'DRAFT',
              notes: 'Draft settlement',
              transactionTypeCode: 'SALE',
              transactionTypeName: 'Penjualan',
              outletId: '1',
              outletName: 'Warung Jajanan Kiyaku',
            },
          ],
        }),
      };

      const app = buildTestApp(repo);
      const res = await request(app)
        .get('/api/v1/accounts/3/mutations?startDate=2026-12-01&endDate=2026-12-10&limit=10&offset=5')
        .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

      expect(res.status).toBe(200);
      expect(repo.findAccountMutations).toHaveBeenCalledWith({
        accountId: '3',
        startDate: '2026-12-01',
        endDate: '2026-12-10',
        limit: 10,
        offset: 5,
      });
      expect(res.body.data.mutations[0].id).toBe('9007199254740995');
      expect(res.body.data.mutations[0].amountExact).toBe('49650.00');
      expect(typeof res.body.data.mutations[0].amountExact).toBe('string');
      expect(res.body.data.mutations[0].transactionStatus).toBe('COMPLETED');
      expect(res.body.data.mutations[1].amountExact).toBe('9999999999999.99');
      expect(res.body.data.mutations[1].transactionStatus).toBe('DRAFT');
      expect(res.body.data.pagination).toEqual({ total: 2, limit: 10, offset: 5 });
    });

    it('returns empty mutations page with accurate total when offset >= total', async () => {
      const repo = {
        findAccountById: vi.fn().mockResolvedValue({
          id: '1',
          code: 'CASH',
          name: 'Kas Tunai',
          accountType: 'CASH',
          isActive: true,
        }),
        findAccountMutations: vi.fn().mockResolvedValue({
          total: 5,
          rows: [],
        }),
      };

      const app = buildTestApp(repo);
      const res = await request(app)
        .get('/api/v1/accounts/1/mutations?limit=10&offset=10')
        .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

      expect(res.status).toBe(200);
      expect(res.body.data.mutations).toEqual([]);
      expect(res.body.data.pagination).toEqual({ total: 5, limit: 10, offset: 10 });
    });

    it('rejects invalid account ID, invalid pagination bounds, and invalid calendar dates (400 ERR_VAL_001)', async () => {
      const repo = { findAccountById: vi.fn(), findAccountMutations: vi.fn() };
      const app = buildTestApp(repo);
      const token = makeToken('ADMIN_PUSAT');

      const badUrls = [
        '/api/v1/accounts/not-a-bigint/mutations',
        '/api/v1/accounts/1/mutations?startDate=2026-12-10&endDate=2026-12-01',
        '/api/v1/accounts/1/mutations?startDate=2026-02-30',
        '/api/v1/accounts/1/mutations?endDate=2026-02-30',
        '/api/v1/accounts/1/mutations?limit=101',
        '/api/v1/accounts/1/mutations?limit=0',
        '/api/v1/accounts/1/mutations?offset=-1',
      ];

      for (const url of badUrls) {
        const res = await request(app).get(url).set('Authorization', `Bearer ${token}`);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('ERR_VAL_001');
      }
      expect(repo.findAccountById).not.toHaveBeenCalled();
    });

    it('returns 404 ERR_NOT_FOUND_001 when account does not exist', async () => {
      const repo = {
        findAccountById: vi.fn().mockResolvedValue(null),
        findAccountMutations: vi.fn(),
      };

      const app = buildTestApp(repo);
      const res = await request(app)
        .get('/api/v1/accounts/999/mutations')
        .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ERR_NOT_FOUND_001');
      expect(repo.findAccountMutations).not.toHaveBeenCalled();
    });

    it('blocks KASIR from accessing account mutations (403 ERR_AUTH_002)', async () => {
      const repo = { findAccountById: vi.fn(), findAccountMutations: vi.fn() };
      const app = buildTestApp(repo);

      const res = await request(app)
        .get('/api/v1/accounts/1/mutations')
        .set('Authorization', `Bearer ${makeToken('KASIR', ['2'])}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ERR_AUTH_002');
      expect(repo.findAccountById).not.toHaveBeenCalled();
    });

    it('handles database error in mutations query (500 ERR_SYS_001)', async () => {
      const repo = {
        findAccountById: vi.fn().mockResolvedValue({
          id: '1',
          code: 'CASH',
          name: 'Kas Tunai',
          accountType: 'CASH',
          isActive: true,
        }),
        findAccountMutations: vi.fn().mockRejectedValue(new Error('db timeout')),
      };

      const app = buildTestApp(repo);
      const res = await request(app)
        .get('/api/v1/accounts/1/mutations')
        .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('ERR_SYS_001');
    });
  });
});
