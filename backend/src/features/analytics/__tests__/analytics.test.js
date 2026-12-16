import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mockQuery = vi.fn();

vi.mock('../../../shared/db.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    query: (...args) => mockQuery(...args),
    checkDbConnection: vi.fn(),
    pool: { query: (...args) => mockQuery(...args) },
  };
});

const { createApp } = await import('../../../app.js');
const { signAccessToken } = await import('../../../shared/auth.middleware.js');
const { analyticsRepository } = await import('../analytics.repository.js');

const JWT_SECRET = 'test-jwt-secret-minimum-16-chars';

function makeToken(role = 'ADMIN_PUSAT', id = '1') {
  return signAccessToken(
    {
      id,
      name: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir Outlet',
      email: `${role.toLowerCase()}@test.invalid`,
      role,
      outlets: role === 'KASIR' ? [{ id: '1' }] : [],
    },
    { jwtSecret: JWT_SECRET }
  );
}

describe('Analytics API (Phase 5.29.7.5)', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  it('rejects unauthenticated requests with 401 and KASIR with 403', async () => {
    const app = createApp({ authDeps: { jwtSecret: JWT_SECRET } });
    const kasirToken = makeToken('KASIR', '2');

    for (const path of ['/api/v1/analytics/overview', '/api/v1/analytics/daily-series', '/api/v1/analytics/products']) {
      const unauth = await request(app).get(path);
      expect(unauth.status).toBe(401);

      const forbidden = await request(app).get(path).set('Authorization', `Bearer ${kasirToken}`);
      expect(forbidden.status).toBe(403);
      expect(forbidden.body.error.code).toBe('ERR_AUTH_002');
    }
  });

  it('allows ADMIN_PUSAT and defaults empty date range to current Jakarta month', async () => {
    const app = createApp({
      authDeps: { jwtSecret: JWT_SECRET },
      analyticsDeps: {
        repo: {
          getOverview: vi.fn(async (filters) => ({
            meta: { dataSource: 'POS', timezone: 'Asia/Jakarta', ...filters, outletId: null },
            sales: {
              saleCount: 0,
              grossSalesExact: '0.00',
              platformFeeExact: '0.00',
              netSalesExact: '0.00',
              averageTransactionValueExact: '0.00',
            },
            expenses: { expenseCount: 0, internalExpensesExact: '0.00', externalExpensesExact: '0.00' },
            profitability: { totalHppExact: '0.00', grossProfitExact: '0.00' },
            accountBalances: [],
            byOutlet: [],
            byPaymentMethod: [],
            bySalesChannel: [],
            byExpenseCategory: [],
          })),
        },
      },
    });

    const token = makeToken('ADMIN_PUSAT', '1');
    const res = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.meta.startDate).toMatch(/^\d{4}-\d{2}-01$/);
    expect(res.body.data.meta.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('validates invalid calendar dates, reversed ranges, and 366-day max range', async () => {
    const app = createApp({
      authDeps: { jwtSecret: JWT_SECRET },
      analyticsDeps: {
        repo: {
          getDailySeries: vi.fn(async (filters) => ({ meta: filters, series: [] })),
        },
      },
    });
    const token = makeToken('ADMIN_PUSAT', '1');

    const badCalendar = await request(app)
      .get('/api/v1/analytics/daily-series?startDate=2026-02-30&endDate=2026-03-01')
      .set('Authorization', `Bearer ${token}`);
    expect(badCalendar.status).toBe(400);

    const reversed = await request(app)
      .get('/api/v1/analytics/daily-series?startDate=2026-12-10&endDate=2026-12-01')
      .set('Authorization', `Bearer ${token}`);
    expect(reversed.status).toBe(400);

    const overMax = await request(app)
      .get('/api/v1/analytics/daily-series?startDate=2025-01-01&endDate=2026-01-02')
      .set('Authorization', `Bearer ${token}`);
    expect(overMax.status).toBe(400);
    expect(overMax.body.error.message).toContain('366');

    const exactMax = await request(app)
      .get('/api/v1/analytics/daily-series?startDate=2024-01-01&endDate=2024-12-31')
      .set('Authorization', `Bearer ${token}`);
    expect(exactMax.status).toBe(200);
  });

  it('enforces ACTIVE_NON_REVERSED, QRIS fee/net, separate INTERNAL/EXTERNAL expenses, BIGINT & NUMERIC precision in overview', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            saleCount: 2,
            expenseCount: 2,
            grossSalesExact: '1234567890123.45',
            platformFeeExact: '8641975230.86',
            netSalesExact: '1225925914892.59',
            averageTransactionValueExact: '617283945061.73',
            totalHppExact: '500000000000.00',
            grossProfitExact: '734567890123.45',
            internalExpensesExact: '200000.00',
            externalExpensesExact: '50000.00',
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            accountId: '9007199254740993',
            accountCode: 'KAS_TUNAI',
            accountName: 'Kas Tunai',
            accountType: 'CASH',
            currentBalanceExact: '1500000.00',
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const result = await analyticsRepository.getOverview({
      startDate: '2026-12-01',
      endDate: '2026-12-16',
    });

    const firstSql = mockQuery.mock.calls[0][0];
    expect(firstSql).toContain("t.status = 'COMPLETED'");
    expect(firstSql).toContain('rev.reversal_of_transaction_id = t.id');
    expect(firstSql).toContain("tt.code = 'SALE'");
    expect(firstSql).toContain("tt.code = 'EXPENSE' AND t.funding_source = 'INTERNAL'");
    expect(firstSql).toContain("tt.code = 'EXPENSE' AND t.funding_source = 'EXTERNAL'");
    expect(firstSql).toContain('COALESCE(td.final_hpp_snapshot, td.hpp_snapshot)');

    expect(result.sales.grossSalesExact).toBe('1234567890123.45');
    expect(result.sales.platformFeeExact).toBe('8641975230.86');
    expect(result.sales.netSalesExact).toBe('1225925914892.59');
    expect(result.expenses.internalExpensesExact).toBe('200000.00');
    expect(result.expenses.externalExpensesExact).toBe('50000.00');
    expect(result.expenses).not.toHaveProperty('totalExpensesExact');
    expect(result.accountBalances[0].accountId).toBe('9007199254740993');
    expect(typeof result.accountBalances[0].accountId).toBe('string');
  });

  it('uses generate_series in Asia/Jakarta for daily-series and handles empty dataset', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] });

    const result = await analyticsRepository.getDailySeries({
      startDate: '2026-12-01',
      endDate: '2026-12-03',
      outletId: '1',
    });

    const sql = mockQuery.mock.calls[0][0];
    expect(sql).toContain("generate_series($1::date, $2::date, interval '1 day')");
    expect(sql).toContain("AT TIME ZONE 'Asia/Jakarta'");
    expect(sql).toContain("t.status = 'COMPLETED'");
    expect(sql).toContain('rev.reversal_of_transaction_id = t.id');
    expect(result.series).toEqual([]);
  });

  it('keeps duplicate product names with different variants separate and distinguishes null vs zero HPP', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            totalRows: 2,
            totalQuantitySoldExact: '5.000',
            totalRevenueExact: '75000.00',
            totalHppExact: null,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            productId: '101',
            sku: 'M01-S',
            productName: 'Bakso Kuah',
            itemType: 'MENU',
            variant: 'S',
            categoryId: '1',
            categoryName: 'Menu Utama',
            salesChannelId: '1',
            salesChannelCode: 'OFFLINE',
            salesChannelName: 'Offline',
            quantitySoldExact: '3.000',
            revenueExact: '45000.00',
            totalHppExact: '0.00',
            hasFinalHppSnapshot: true,
            grossProfitExact: '45000.00',
          },
          {
            productId: '102',
            sku: 'M01-M',
            productName: 'Bakso Kuah',
            itemType: 'MENU',
            variant: 'M',
            categoryId: '1',
            categoryName: 'Menu Utama',
            salesChannelId: '1',
            salesChannelCode: 'OFFLINE',
            salesChannelName: 'Offline',
            quantitySoldExact: '2.000',
            revenueExact: '30000.00',
            totalHppExact: null,
            hasFinalHppSnapshot: false,
            grossProfitExact: null,
          },
        ],
      });

    const result = await analyticsRepository.getProducts({
      startDate: '2026-12-01',
      endDate: '2026-12-16',
    });

    const itemSql = mockQuery.mock.calls[1][0];
    expect(itemSql).toContain('GROUP BY p.id, p.sku, p.name, p.item_type, p.variant');
    expect(result.items).toHaveLength(2);
    expect(result.items[0].variant).toBe('S');
    expect(result.items[0].totalHppExact).toBe('0.00');
    expect(result.items[1].variant).toBe('M');
    expect(result.items[1].totalHppExact).toBeNull();
    expect(result.items[1].grossProfitExact).toBeNull();
  });

  it('keeps QRIS platform_fee separated from net sales and excluded from product item revenue', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            saleCount: 1,
            expenseCount: 0,
            grossSalesExact: '100000.00',
            platformFeeExact: '700.00',
            netSalesExact: '99300.00',
            averageTransactionValueExact: '100000.00',
            totalHppExact: '45000.00',
            grossProfitExact: '55000.00',
            internalExpensesExact: '0.00',
            externalExpensesExact: '0.00',
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          {
            paymentMethodId: '2',
            paymentMethodCode: 'QRIS',
            paymentMethodName: 'QRIS',
            transactionCount: 1,
            grossSalesExact: '100000.00',
            platformFeeExact: '700.00',
            netSalesExact: '99300.00',
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const overview = await analyticsRepository.getOverview({
      startDate: '2026-12-15',
      endDate: '2026-12-15',
    });

    expect(overview.sales.grossSalesExact).toBe('100000.00');
    expect(overview.sales.platformFeeExact).toBe('700.00');
    expect(overview.sales.netSalesExact).toBe('99300.00');
    expect(overview.byPaymentMethod[0].paymentMethodCode).toBe('QRIS');
    expect(overview.byPaymentMethod[0].platformFeeExact).toBe('700.00');
    expect(overview.byPaymentMethod[0].netSalesExact).toBe('99300.00');
  });

  it('handles TRANSFER payment without QRIS platform fee', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            saleCount: 1,
            expenseCount: 0,
            grossSalesExact: '150000.00',
            platformFeeExact: '0.00',
            netSalesExact: '150000.00',
            averageTransactionValueExact: '150000.00',
            totalHppExact: '70000.00',
            grossProfitExact: '80000.00',
            internalExpensesExact: '0.00',
            externalExpensesExact: '0.00',
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          {
            paymentMethodId: '3',
            paymentMethodCode: 'TRANSFER',
            paymentMethodName: 'Transfer Bank',
            transactionCount: 1,
            grossSalesExact: '150000.00',
            platformFeeExact: '0.00',
            netSalesExact: '150000.00',
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const overview = await analyticsRepository.getOverview({
      startDate: '2026-12-15',
      endDate: '2026-12-15',
    });

    expect(overview.byPaymentMethod[0].paymentMethodCode).toBe('TRANSFER');
    expect(overview.byPaymentMethod[0].platformFeeExact).toBe('0.00');
    expect(overview.byPaymentMethod[0].netSalesExact).toBe(overview.byPaymentMethod[0].grossSalesExact);
  });

  it('preserves zero HPP (0.00) distinctly from NULL HPP in products and COALESCE fallback', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            totalRows: 2,
            totalQuantitySoldExact: '2.000',
            totalRevenueExact: '20000.00',
            totalHppExact: '0.00',
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            productId: '201',
            sku: 'Z-01',
            productName: 'Produk HPP Nol',
            itemType: 'TAMBAHAN',
            variant: null,
            categoryId: '1',
            categoryName: 'Tambahan',
            salesChannelId: '1',
            salesChannelCode: 'OFFLINE',
            salesChannelName: 'Offline',
            quantitySoldExact: '1.000',
            revenueExact: '10000.00',
            totalHppExact: '0.00',
            hasFinalHppSnapshot: true,
            grossProfitExact: '10000.00',
          },
          {
            productId: '202',
            sku: 'N-01',
            productName: 'Produk HPP Null',
            itemType: 'MENU',
            variant: null,
            categoryId: '1',
            categoryName: 'Menu',
            salesChannelId: '1',
            salesChannelCode: 'OFFLINE',
            salesChannelName: 'Offline',
            quantitySoldExact: '1.000',
            revenueExact: '10000.00',
            totalHppExact: null,
            hasFinalHppSnapshot: false,
            grossProfitExact: null,
          },
        ],
      });

    const products = await analyticsRepository.getProducts({
      startDate: '2026-12-15',
      endDate: '2026-12-15',
    });

    const sql = mockQuery.mock.calls[1][0];
    expect(sql).toContain('COALESCE(td.final_hpp_snapshot, td.hpp_snapshot)');
    expect(products.items[0].totalHppExact).toBe('0.00');
    expect(products.items[0].totalHppExact).not.toBeNull();
    expect(products.items[1].totalHppExact).toBeNull();
  });

  it('uses half-open sargable Asia/Jakarta TIMESTAMPTZ boundaries without 23:59:59.999', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] });

    await analyticsRepository.getDailySeries({
      startDate: '2026-12-15',
      endDate: '2026-12-15',
    });

    const sql = mockQuery.mock.calls[0][0];
    expect(sql).toContain("t.transaction_date >= ($1::date::timestamp AT TIME ZONE 'Asia/Jakarta')");
    expect(sql).toContain("t.transaction_date < (($2::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')");
    expect(sql).toContain('WHERE td.transaction_id IN (SELECT id FROM filtered_tx)');
    expect(sql).not.toContain('23:59:59');
  });
});
