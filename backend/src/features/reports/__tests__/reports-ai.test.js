import { Writable } from 'node:stream';
import pino from 'pino';
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/auth.middleware.js';
import { pool } from '../../../shared/db.js';
import { LOG_REDACT_OPTIONS } from '../../../shared/logger.js';
import { reportsRepository } from '../reports.repository.js';

const JWT_SECRET = 'test-jwt-secret-minimum-16-chars';

function makeAccessOpts() {
  return {
    findAssignment: async (userId, outletId) =>
      userId === '2' && outletId === '1' ? { isOutletAdmin: false } : null,
  };
}

function createInMemoryReportsRepo() {
  return {
    async getDashboardSummary({ role, outletId } = {}) {
      return {
        saleCount: role === 'ADMIN_PUSAT' && !outletId ? 5 : 2,
        expenseCount: 1,
        totalTransactions: role === 'ADMIN_PUSAT' && !outletId ? 6 : 3,
        totalGrossSalesExact: role === 'ADMIN_PUSAT' && !outletId ? '250000.00' : '100000.00',
        totalRevenueExact: role === 'ADMIN_PUSAT' && !outletId ? '245000.00' : '100000.00',
        totalExpenseExact: '50000.00',
        byOutlet: [],
        byPaymentMethod: [],
      };
    },
    async getSalesReport() {
      return {
        items: [{ id: '10', netAmountExact: '100000.00' }],
        totals: { totalCount: 1, totalGrossExact: '100000.00', totalPlatformFeeExact: '0.00', totalNetExact: '100000.00' },
      };
    },
    async getExpensesReport() {
      return {
        items: [{ id: '11', fundingSource: 'INTERNAL', amountExact: '50000.00' }],
        byCategory: [],
        byFundingSource: [{ fundingSource: 'INTERNAL', count: 1, totalAmountExact: '50000.00' }],
        totals: { totalCount: 1, totalAmountExact: '50000.00' },
      };
    },
    async getFinancialReport() {
      return {
        balances: [{ accountId: '1', accountCode: 'KAS_TUNAI', currentBalanceExact: '150000.00' }],
        cashFlowSummary: { totalInExact: '250000.00', totalOutExact: '50000.00', netCashFlowExact: '200000.00' },
        mutations: [],
      };
    },
    async getHppMarginReport() {
      return {
        productPerformance: [
          {
            productId: '1',
            productName: 'Seblak Original',
            totalFinalHppExact: '6500.00',
            totalPackagingHppExact: '1000.00',
            totalOperationalHppExact: '500.00',
            grossMarginExact: '5500.00',
          },
        ],
        channelPricingAndHpp: [],
      };
    },
    async getDailySummary({ date, role, outletId } = {}) {
      return {
        date: date || '2026-12-08',
        totalIncome: role === 'ADMIN_PUSAT' && !outletId ? 250000 : 100000,
        totalIncomeExact: role === 'ADMIN_PUSAT' && !outletId ? '250000.00' : '100000.00',
        totalExpense: 50000,
        totalExpenseExact: '50000.00',
        cashIncome: 170000,
        qrisIncome: 80000,
        saleCount: 2,
        expenseCount: 1,
        discrepancyHistory: [
          {
            id: '9001',
            cashDiscrepancy: -5000,
            qrisDiscrepancy: 0,
            totalDiscrepancy: -5000,
          },
        ],
      };
    },
    async getProductsHpp() {
      return [
        {
          id: '1',
          name: 'Seblak Original',
          category: 'seblak',
          sellingPrice: 12000,
          hppCost: 6500,
        },
      ];
    },
  };
}

describe('Phase 5.18: Reports & Grounded AI Assistant', () => {
  const adminToken = signAccessToken(
    {
      id: '1',
      name: 'Admin Pusat',
      email: 'pusat@kiyaku.id',
      role: 'ADMIN_PUSAT',
      roleName: 'Admin Pusat',
      outlets: [{ id: '1' }],
    },
    { jwtSecret: JWT_SECRET }
  );
  const kasirToken = signAccessToken(
    {
      id: '2',
      name: 'Kasir Cabang',
      email: 'kasir@kiyaku.id',
      role: 'KASIR',
      roleName: 'Kasir',
      outlets: [{ id: '1' }],
    },
    { jwtSecret: JWT_SECRET }
  );

  it('returns daily, dashboard, sales, expenses, financial, and hpp-margin reports for ADMIN_PUSAT', async () => {
    const reportsRepo = createInMemoryReportsRepo();
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: JWT_SECRET },
      reportsDeps: { repo: reportsRepo, accessOpts: makeAccessOpts() },
    });

    const dailyRes = await request(app)
      .get('/api/v1/reports/daily?date=2026-12-08')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dailyRes.status).toBe(200);
    expect(dailyRes.body.data.totalIncome).toBe(250000);
    expect(dailyRes.body.data.netProfit).toBe(200000);
    expect(dailyRes.body.data.hasTransactions).toBe(true);

    const dashRes = await request(app)
      .get('/api/v1/reports/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.saleCount).toBe(5);

    const salesRes = await request(app)
      .get('/api/v1/reports/sales')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(salesRes.status).toBe(200);

    const expRes = await request(app)
      .get('/api/v1/reports/expenses')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(expRes.status).toBe(200);

    const finRes = await request(app)
      .get('/api/v1/reports/financial')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(finRes.status).toBe(200);
    expect(finRes.body.data.balances[0].currentBalanceExact).toBe('150000.00');

    const hppRes = await request(app)
      .get('/api/v1/reports/hpp-margin')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(hppRes.status).toBe(200);
    expect(hppRes.body.data.productPerformance[0].totalFinalHppExact).toBe('6500.00');
  });

  it('enforces KASIR outlet isolation on operational reports and blocks KASIR from financial, hpp-margin, and AI', async () => {
    const reportsRepo = createInMemoryReportsRepo();
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: JWT_SECRET },
      reportsDeps: { repo: reportsRepo, accessOpts: makeAccessOpts() },
    });

    const allowedDaily = await request(app)
      .get('/api/v1/reports/daily?outletId=1')
      .set('Authorization', `Bearer ${kasirToken}`);
    expect(allowedDaily.status).toBe(200);

    const forbiddenDaily = await request(app)
      .get('/api/v1/reports/daily?outletId=2')
      .set('Authorization', `Bearer ${kasirToken}`);
    expect(forbiddenDaily.status).toBe(403);

    const finKasir = await request(app)
      .get('/api/v1/reports/financial')
      .set('Authorization', `Bearer ${kasirToken}`);
    expect(finKasir.status).toBe(403);
    expect(finKasir.body.error.code).toBe('ERR_AUTH_002');

    const hppKasir = await request(app)
      .get('/api/v1/reports/hpp-margin')
      .set('Authorization', `Bearer ${kasirToken}`);
    expect(hppKasir.status).toBe(403);
    expect(hppKasir.body.error.code).toBe('ERR_AUTH_002');

    const aiKasirRes = await request(app)
      .post('/api/v1/ai/ask')
      .set('Authorization', `Bearer ${kasirToken}`)
      .send({ question: 'Berapa laba hari ini?' });
    expect(aiKasirRes.status).toBe(403);
    expect(aiKasirRes.body.error.code).toBe('ERR_AUTH_002');

    const unauthRes = await request(app)
      .get('/api/v1/reports/daily')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.error.code).toBe('ERR_AUTH_001');
  });

  it('answers ADMIN_PUSAT question grounded in authorized data via mocked Gemini API using x-goog-api-key header', async () => {
    const reportsRepo = createInMemoryReportsRepo();
    let capturedPrompt = '';
    let capturedUrl = '';
    let capturedHeaders = {};
    let finishReason = 'STOP';
    const mockFetch = async (url, options) => {
      capturedUrl = url;
      capturedHeaders = options.headers || {};
      const payload = JSON.parse(options.body);
      capturedPrompt = payload.contents[0].parts[0].text;
      return {
        ok: true,
        async json() {
          return {
            candidates: [
              {
                finishReason,
                content: {
                  parts: [
                    { thought: true, text: 'Internal reasoning' },
                    { text: 'Laba bersih harian tercatat Rp 200.000.' },
                    { text: '\nProduk dengan margin tinggi adalah Seblak Original.' },
                  ],
                },
              },
            ],
          };
        },
      };
    };

    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: JWT_SECRET },
      reportsDeps: { repo: reportsRepo, accessOpts: makeAccessOpts() },
      aiDeps: {
        apiKey: 'mock-gemini-key',
        fetchImpl: mockFetch,
      },
    });

    const aiRes = await request(app)
      .post('/api/v1/ai/ask')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ question: 'Berapa laba bersih harian dan produk margin tertinggi?' });

    expect(aiRes.status).toBe(200);
    expect(aiRes.body.data.answer).toContain('200.000');
    expect(aiRes.body.data.answer).toContain('Produk dengan margin tinggi adalah Seblak Original.');
    expect(aiRes.body.data.answer).not.toContain('Internal reasoning');
    expect(capturedPrompt).toContain('bahasa Indonesia');
    expect(aiRes.body.data.contextSummary.netProfit).toBe(200000);
    expect(capturedUrl).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'
    );
    expect(capturedUrl).not.toContain('key=');
    expect(capturedUrl).not.toContain('mock-gemini-key');
    expect(capturedHeaders['x-goog-api-key']).toBe('mock-gemini-key');
    expect(capturedPrompt).toContain('Seblak Original');
    expect(capturedPrompt).toContain('KAS_TUNAI');
    expect(capturedPrompt).not.toContain('mock-gemini-key');

    finishReason = 'MAX_TOKENS';
    const incomplete = await request(app)
      .post('/api/v1/ai/ask')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ question: 'Ringkasan laba hari ini?' });
    expect(incomplete.status).toBe(502);
    expect(incomplete.body.error.message).toContain('belum menyelesaikan jawaban');
    expect(incomplete.body.data).toBeUndefined();
  });

  it('sanitizes Gemini API errors and keeps secret headers redacted in logger', async () => {
    const reportsRepo = createInMemoryReportsRepo();
    const failingFetch = async () => ({
      ok: false,
      status: 500,
    });

    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: JWT_SECRET },
      reportsDeps: { repo: reportsRepo, accessOpts: makeAccessOpts() },
      aiDeps: {
        apiKey: 'mock-gemini-key',
        fetchImpl: failingFetch,
      },
    });

    const aiRes = await request(app)
      .post('/api/v1/ai/ask')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ question: 'Ringkasan hari ini?' });

    expect(aiRes.status).toBe(502);
    expect(aiRes.body.error.code).toBe('ERR_AI_002');
    expect(JSON.stringify(aiRes.body)).not.toContain('mock-gemini-key');

    const sentinel = 'sentinel-123';
    const lines = [];
    const stream = new Writable({
      write(chunk, _encoding, callback) {
        lines.push(chunk.toString());
        callback();
      },
    });
    const testLogger = pino({ level: 'info', redact: LOG_REDACT_OPTIONS }, stream);

    testLogger.info({ GEMINI_API_KEY: sentinel }, 'case-a');
    testLogger.info({ 'x-goog-api-key': sentinel }, 'case-b');
    testLogger.info({ req: { headers: { 'x-goog-api-key': sentinel } } }, 'case-c');
    testLogger.info({ headers: { 'x-goog-api-key': sentinel } }, 'case-d');
    testLogger.info({ method: 'POST', model: 'gemini-3.5-flash-lite' }, 'case-e');

    const rawOutput = lines.join('');
    expect(rawOutput).not.toContain(sentinel);

    const parsed = lines.map((line) => JSON.parse(line));
    expect(parsed[0].GEMINI_API_KEY).toBe('[REDACTED]');
    expect(parsed[1]['x-goog-api-key']).toBe('[REDACTED]');
    expect(parsed[2].req.headers['x-goog-api-key']).toBe('[REDACTED]');
    expect(parsed[3].headers['x-goog-api-key']).toBe('[REDACTED]');
    expect(parsed[4].method).toBe('POST');
    expect(parsed[4].model).toBe('gemini-3.5-flash-lite');
  });

  it('returns 503 ERR_AI_001 when GEMINI_API_KEY is not configured instead of dummy data', async () => {
    const reportsRepo = createInMemoryReportsRepo();
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: JWT_SECRET },
      reportsDeps: { repo: reportsRepo, accessOpts: makeAccessOpts() },
      aiDeps: { apiKey: '' },
    });

    const aiRes = await request(app)
      .post('/api/v1/ai/ask')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ question: 'Ringkasan hari ini?' });

    expect(aiRes.status).toBe(503);
    expect(aiRes.body.error.code).toBe('ERR_AI_001');
  });

  it('excludes superseded originals with COMPLETED replacements across all reportsRepository active queries', async () => {
    const querySpy = vi.spyOn(pool, 'query').mockImplementation(async (sql) => {
      if (sql.includes('COUNT(*)::int AS total')) return { rows: [{ total: 0 }] };
      return { rows: [] };
    });

    try {
      await reportsRepository.getDashboardSummary({ role: 'ADMIN_PUSAT' });
      await reportsRepository.getSalesReport({ role: 'ADMIN_PUSAT', limit: 10, offset: 0 });
      await reportsRepository.getExpensesReport({ role: 'ADMIN_PUSAT', limit: 10, offset: 0 });
      await reportsRepository.getHppMarginReport({ outletId: '1' });
      await reportsRepository.getDailySummary({ role: 'ADMIN_PUSAT', date: '2026-12-16' });

      const activeSqlCalls = querySpy.mock.calls
        .map((c) => c[0])
        .filter((sql) => sql.includes("t.status = 'COMPLETED'"));

      expect(activeSqlCalls.length).toBeGreaterThanOrEqual(5);
      for (const sql of activeSqlCalls) {
        expect(sql).toContain('WHERE rev.reversal_of_transaction_id = t.id');
        expect(sql).toContain('WHERE rep.corrected_from_transaction_id = t.id');
        expect(sql).toContain("AND rep.status = 'COMPLETED'");
      }
    } finally {
      querySpy.mockRestore();
    }
  });
});
