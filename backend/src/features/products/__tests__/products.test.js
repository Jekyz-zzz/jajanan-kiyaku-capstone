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
            itemType: 'MENU',
            variant: null,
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

describe('Phase 5.29.3.1: Product itemType & variant Integration', () => {
  it('returns itemType and variant in GET /api/v1/products and GET /api/v1/products/:id', async () => {
    const repo = {
      findProducts: vi.fn().mockResolvedValue({
        total: 2,
        rows: [
          {
            id: '101',
            categoryId: '1',
            categoryName: 'Dimsum',
            sku: 'DMS-ORI',
            name: 'Dimsum',
            unit: 'porsi',
            hppMethod: 'FIXED',
            itemType: 'MENU',
            variant: 'Original',
            isActive: true,
          },
          {
            id: '102',
            categoryId: '2',
            categoryName: 'Seblak',
            sku: 'TOP-CEKER',
            name: 'Ceker',
            unit: 'pcs',
            hppMethod: 'FIXED',
            itemType: 'TOPPING',
            variant: null,
            isActive: true,
          },
        ],
      }),
      findProductById: vi.fn().mockResolvedValue({
        id: '103',
        categoryId: '3',
        categoryName: 'Minuman',
        sku: 'TAM-ES',
        name: 'Es Batu',
        unit: 'cup',
        hppMethod: 'FIXED',
        itemType: 'TAMBAHAN',
        variant: 'Cup Besar',
        isActive: true,
      }),
    };

    const app = buildTestApp(repo);
    const listRes = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items[0]).toMatchObject({
      id: '101',
      itemType: 'MENU',
      variant: 'Original',
    });
    expect(listRes.body.data.items[1]).toMatchObject({
      id: '102',
      itemType: 'TOPPING',
      variant: null,
    });

    const detailRes = await request(app)
      .get('/api/v1/products/103')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data).toMatchObject({
      id: '103',
      itemType: 'TAMBAHAN',
      variant: 'Cup Besar',
    });
  });

  it('validates itemType enum and variant length/non-empty on POST /api/v1/products', async () => {
    const repo = {
      findProductByName: vi.fn().mockResolvedValue(null),
      createProduct: vi.fn().mockResolvedValue({
        id: '201',
        categoryId: '1',
        categoryName: 'Seblak',
        sku: 'TOP-BAKSO',
        name: 'Bakso',
        unit: 'pcs',
        hppMethod: 'FIXED',
        itemType: 'TOPPING',
        variant: 'Urat',
        isActive: true,
      }),
      findProductPrices: vi.fn().mockResolvedValue([]),
    };
    const app = buildTestApp(repo);
    const token = makeToken('ADMIN_PUSAT');

    const okRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Bakso',
        itemType: 'TOPPING',
        variant: 'Urat',
      });
    expect(okRes.status).toBe(201);
    expect(repo.findProductByName).toHaveBeenCalledWith('Bakso', null, 'Urat');
    expect(repo.createProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Bakso',
        itemType: 'TOPPING',
        variant: 'Urat',
      })
    );
    expect(okRes.body.data).toMatchObject({ itemType: 'TOPPING', variant: 'Urat' });

    const badEnum = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Invalid Item', itemType: 'SNACK' });
    expect(badEnum.status).toBe(400);
    expect(badEnum.body.error.code).toBe('ERR_VAL_001');

    const emptyVariant = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Empty Variant', variant: '   ' });
    expect(emptyVariant.status).toBe(400);
    expect(emptyVariant.body.error.code).toBe('ERR_VAL_001');

    const tooLongVariant = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Long Variant', variant: 'a'.repeat(151) });
    expect(tooLongVariant.status).toBe(400);
    expect(tooLongVariant.body.error.code).toBe('ERR_VAL_001');
  });

  it('supports partial PATCH /api/v1/products/:id without wiping itemType or variant', async () => {
    const repo = {
      findProductById: vi.fn().mockResolvedValue({
        id: '301',
        categoryId: '1',
        categoryName: 'Dimsum',
        sku: 'DMS-01',
        name: 'Dimsum',
        unit: 'porsi',
        hppMethod: 'FIXED',
        itemType: 'MENU',
        variant: 'Mentai',
        isActive: true,
      }),
      findProductByName: vi.fn().mockResolvedValue(null),
      updateProduct: vi.fn().mockResolvedValue({
        id: '301',
        categoryId: '1',
        categoryName: 'Dimsum',
        sku: 'DMS-01',
        name: 'Dimsum',
        unit: 'box',
        hppMethod: 'FIXED',
        itemType: 'MENU',
        variant: 'Mentai',
        isActive: true,
      }),
      findProductPrices: vi.fn().mockResolvedValue([]),
    };
    const app = buildTestApp(repo);
    const res = await request(app)
      .patch('/api/v1/products/301')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`)
      .send({ unit: 'box' });

    expect(res.status).toBe(200);
    expect(repo.updateProduct).toHaveBeenCalledWith('301', {
      unit: 'box',
      sku: undefined,
    });
    expect(res.body.data).toMatchObject({
      id: '301',
      unit: 'box',
      itemType: 'MENU',
      variant: 'Mentai',
    });
  });

  it('findProductByName disambiguates variants and avoids arbitrary picks when ambiguous', async () => {
    const { productsRepository } = await import('../products.repository.js');
    const dbMod = await import('../../../shared/db.js');
    const spy = vi.spyOn(dbMod, 'query');

    // Specific variant match
    spy.mockResolvedValueOnce({
      rows: [{ id: '10', name: 'Dimsum', variant: 'Mentai', itemType: 'MENU' }],
    });
    const matched = await productsRepository.findProductByName('Dimsum', null, 'Mentai');
    expect(matched).toMatchObject({ id: '10', variant: 'Mentai' });

    // Ambiguous without variant -> 2 rows returned -> returns null instead of picking arbitrarily
    spy.mockResolvedValueOnce({
      rows: [
        { id: '10', name: 'Dimsum', variant: 'Mentai', itemType: 'MENU' },
        { id: '11', name: 'Dimsum', variant: 'Original', itemType: 'MENU' },
      ],
    });
    const ambiguous = await productsRepository.findProductByName('Dimsum');
    expect(ambiguous).toBeNull();

    // Unambiguous legacy product without variant -> 1 row returned -> returns it
    spy.mockResolvedValueOnce({
      rows: [{ id: '12', name: 'Seblak', variant: null, itemType: 'MENU' }],
    });
    const legacy = await productsRepository.findProductByName('Seblak');
    expect(legacy).toMatchObject({ id: '12', variant: null, itemType: 'MENU' });

    spy.mockRestore();
  });
});
