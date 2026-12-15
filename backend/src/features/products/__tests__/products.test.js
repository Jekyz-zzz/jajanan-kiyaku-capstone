import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/auth.middleware.js';

const TEST_SECRET = 'test-jwt-secret-minimum-16-chars';

function makeToken(role = 'ADMIN_PUSAT', userId = '9007199254740993', outletIds = ['1']) {
  return signAccessToken(
    {
      id: userId,
      name: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir Cabang',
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
    productsCatalogDeps: { repo },
  });
}

describe('Phase 5.2: Products & Prices Read-Only API', () => {
  it('allows ADMIN_PUSAT to list products with search, categoryId, isActive, pagination, and BIGINT string IDs', async () => {
    const repo = {
      findProducts: vi.fn().mockResolvedValue({
        total: 1,
        rows: [
          {
            id: '9007199254740993',
            categoryId: '10',
            categoryName: 'Makanan',
            sku: 'PRD-DIMSUM-01',
            name: 'Dimsum Mentai',
            unit: 'porsi',
            hppMethod: 'FIXED',
            isActive: true,
          },
        ],
      }),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/products?isActive=true&categoryId=10&search=dimsum&limit=10&offset=0')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

    expect(res.status).toBe(200);
    expect(repo.findProducts).toHaveBeenCalledWith({
      role: 'ADMIN_PUSAT',
      userId: '9007199254740993',
      isActive: true,
      categoryId: '10',
      search: 'dimsum',
      limit: 10,
      offset: 0,
    });
    expect(res.body).toEqual({
      success: true,
      data: {
        items: [
          {
            id: '9007199254740993',
            categoryId: '10',
            categoryName: 'Makanan',
            sku: 'PRD-DIMSUM-01',
            name: 'Dimsum Mentai',
            unit: 'porsi',
            hppMethod: 'FIXED',
            isActive: true,
          },
        ],
        pagination: { total: 1, limit: 10, offset: 0 },
      },
    });
    expect(typeof res.body.data.items[0].id).toBe('string');
    expect(typeof res.body.data.items[0].categoryId).toBe('string');
  });

  it('scopes KASIR product list to JWT sub userId without accepting userId query param', async () => {
    const repo = {
      findProducts: vi.fn().mockResolvedValue({
        total: 1,
        rows: [
          {
            id: '1',
            categoryId: null,
            categoryName: null,
            sku: 'PRD-01',
            name: 'Dimsum Original',
            unit: 'porsi',
            hppMethod: 'FIXED',
            isActive: true,
          },
        ],
      }),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${makeToken('KASIR', '22', ['2'])}`);

    expect(res.status).toBe(200);
    expect(repo.findProducts).toHaveBeenCalledWith({
      role: 'KASIR',
      userId: '22',
      isActive: undefined,
      categoryId: undefined,
      search: undefined,
      limit: 20,
      offset: 0,
    });

    const badParam = await request(app)
      .get('/api/v1/products?userId=1')
      .set('Authorization', `Bearer ${makeToken('KASIR', '22', ['2'])}`);
    expect(badParam.status).toBe(400);
    expect(badParam.body.error.code).toBe('ERR_VAL_001');
  });

  it('allows ADMIN_PUSAT and authorized KASIR to get product detail, returning 404 when unavailable or inactive', async () => {
    const repo = {
      findProductById: vi
        .fn()
        .mockResolvedValueOnce({
          id: '5',
          categoryId: '1',
          categoryName: 'Makanan',
          sku: 'PRD-05',
          name: 'Cireng Isi',
          unit: 'porsi',
          hppMethod: 'CUSTOM',
          isActive: false,
        })
        .mockResolvedValueOnce(null),
    };

    const app = buildTestApp(repo);
    const adminRes = await request(app)
      .get('/api/v1/products/5')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.hppMethod).toBe('CUSTOM');
    expect(adminRes.body.data.isActive).toBe(false);

    const kasirRes = await request(app)
      .get('/api/v1/products/5')
      .set('Authorization', `Bearer ${makeToken('KASIR', '22', ['2'])}`);
    expect(kasirRes.status).toBe(404);
    expect(kasirRes.body.error.code).toBe('ERR_NOT_FOUND_001');
  });

  it('returns product sales-channel prices with exact string priceExact for authorized product', async () => {
    const repo = {
      findProductById: vi.fn().mockResolvedValue({
        id: '9007199254740993',
        categoryId: '1',
        categoryName: 'Makanan',
        sku: 'PRD-01',
        name: 'Dimsum Mentai',
        unit: 'porsi',
        hppMethod: 'FIXED',
        isActive: true,
      }),
      findProductPrices: vi.fn().mockResolvedValue([
        {
          id: '101',
          productId: '9007199254740993',
          salesChannelId: '1',
          salesChannelCode: 'OFFLINE',
          salesChannelName: 'Penjualan Offline',
          isOnline: false,
          price: 15000,
          priceExact: '15000.00',
        },
        {
          id: '102',
          productId: '9007199254740993',
          salesChannelId: '3',
          salesChannelCode: 'GOFOOD',
          salesChannelName: 'GoFood',
          isOnline: true,
          price: 18500.5,
          priceExact: '18500.50',
        },
      ]),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/products/9007199254740993/prices')
      .set('Authorization', `Bearer ${makeToken('KASIR', '22', ['2'])}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        productId: '9007199254740993',
        prices: [
          {
            id: '101',
            productId: '9007199254740993',
            salesChannelId: '1',
            salesChannelCode: 'OFFLINE',
            salesChannelName: 'Penjualan Offline',
            isOnline: false,
            price: 15000,
            priceExact: '15000.00',
          },
          {
            id: '102',
            productId: '9007199254740993',
            salesChannelId: '3',
            salesChannelCode: 'GOFOOD',
            salesChannelName: 'GoFood',
            isOnline: true,
            price: 18500.5,
            priceExact: '18500.50',
          },
        ],
      },
    });
    expect(typeof res.body.data.prices[1].priceExact).toBe('string');
  });

  it('returns 404 when KASIR requests prices for an inaccessible or inactive product', async () => {
    const repo = {
      findProductById: vi.fn().mockResolvedValue(null),
      findProductPrices: vi.fn(),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/products/99/prices')
      .set('Authorization', `Bearer ${makeToken('KASIR', '22', ['2'])}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ERR_NOT_FOUND_001');
    expect(repo.findProductPrices).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated requests (401) and invalid IDs/pagination params (400 ERR_VAL_001)', async () => {
    const repo = { findProducts: vi.fn(), findProductById: vi.fn(), findProductPrices: vi.fn() };
    const app = buildTestApp(repo);

    const unauth = await request(app).get('/api/v1/products');
    expect(unauth.status).toBe(401);

    const token = makeToken('ADMIN_PUSAT');
    const badUrls = [
      '/api/v1/products/not-a-bigint',
      '/api/v1/products/not-a-bigint/prices',
      '/api/v1/products?limit=101',
      '/api/v1/products?limit=0',
      '/api/v1/products?offset=-1',
      '/api/v1/products?categoryId=abc',
      '/api/v1/products?isActive=yes',
    ];

    for (const url of badUrls) {
      const res = await request(app).get(url).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('ERR_VAL_001');
    }
  });
});
