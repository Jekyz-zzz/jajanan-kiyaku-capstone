import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/auth.middleware.js';

const TEST_SECRET = 'test-jwt-secret-minimum-16-chars';

function makeToken(role = 'ADMIN_PUSAT') {
  return signAccessToken(
    {
      id: '9007199254740993',
      name: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir Cabang',
      email: role === 'ADMIN_PUSAT' ? 'pusat@kiyaku.id' : 'kasir@kiyaku.id',
      role,
      roleName: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir',
      outlets: [{ id: '1' }],
    },
    { jwtSecret: TEST_SECRET }
  );
}

function buildTestApp(repo, reportsRepo) {
  return createApp({
    checkDb: async () => {},
    authDeps: { jwtSecret: TEST_SECRET },
    recipesDeps: { repo },
    reportsDeps: reportsRepo ? { repo: reportsRepo } : {},
  });
}

describe('Phase 5.3: Recipes & HPP Read-Only API', () => {
  it('allows ADMIN_PUSAT to list multi-version recipes with BIGINT string IDs and exact yield string', async () => {
    const repo = {
      findProductById: vi.fn().mockResolvedValue({ id: '9007199254740993', hppMethod: 'FIXED' }),
      findRecipesByProductId: vi.fn().mockResolvedValue([
        {
          id: '20',
          productId: '9007199254740993',
          version: 2,
          yieldQuantity: 10.5,
          yieldQuantityExact: '10.500',
          yieldUnit: 'porsi',
          effectiveFrom: '2026-12-01',
          effectiveUntil: null,
          isActive: true,
        },
        {
          id: '19',
          productId: '9007199254740993',
          version: 1,
          yieldQuantity: 10,
          yieldQuantityExact: '10.000',
          yieldUnit: 'porsi',
          effectiveFrom: '2026-11-01',
          effectiveUntil: '2026-11-30',
          isActive: false,
        },
      ]),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/products/9007199254740993/recipes')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

    expect(res.status).toBe(200);
    expect(res.body.data.recipes).toHaveLength(2);
    expect(res.body.data.recipes[0].version).toBe(2);
    expect(res.body.data.recipes[0].yieldQuantityExact).toBe('10.500');
    expect(res.body.data.recipes[1].isActive).toBe(false);
  });

  it('returns recipe detail with ingredient list and enforces recipe ownership by productId', async () => {
    const repo = {
      findProductById: vi.fn().mockResolvedValue({ id: '1', hppMethod: 'FIXED' }),
      findRecipeById: vi
        .fn()
        .mockResolvedValueOnce({
          id: '10',
          productId: '1',
          version: 1,
          yieldQuantity: 1,
          yieldQuantityExact: '1.000',
          yieldUnit: 'porsi',
          effectiveFrom: '2026-12-01',
          effectiveUntil: null,
          isActive: true,
        })
        .mockResolvedValueOnce(null),
      findRecipeDetails: vi.fn().mockResolvedValue([
        {
          id: '501',
          ingredientId: '9007199254740999',
          code: 'ING-AYAM',
          name: 'Daging Ayam',
          quantity: 120.25,
          quantityExact: '120.2500',
          unit: 'gram',
          ingredientIsActive: true,
        },
      ]),
    };

    const app = buildTestApp(repo);
    const okRes = await request(app)
      .get('/api/v1/products/1/recipes/10')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

    expect(okRes.status).toBe(200);
    expect(okRes.body.data.details[0].ingredientId).toBe('9007199254740999');
    expect(okRes.body.data.details[0].quantityExact).toBe('120.2500');

    const mismatchRes = await request(app)
      .get('/api/v1/products/1/recipes/999')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);
    expect(mismatchRes.status).toBe(404);
    expect(mismatchRes.body.error.code).toBe('ERR_NOT_FOUND_001');
  });

  it('returns active and inactive custom components for ADMIN_PUSAT with nullable ingredientId and exact unitCostExact', async () => {
    const repo = {
      findProductById: vi.fn().mockResolvedValue({ id: '7', hppMethod: 'CUSTOM' }),
      findCustomComponents: vi.fn().mockResolvedValue([
        {
          id: '701',
          productId: '7',
          ingredientId: null,
          componentName: 'Extra Keju Lumer',
          unit: 'porsi',
          unitCost: 2500.75,
          unitCostExact: '2500.7500',
          isActive: true,
          sortOrder: 1,
        },
        {
          id: '702',
          productId: '7',
          ingredientId: '12',
          componentName: 'Topping Lama',
          unit: 'porsi',
          unitCost: 1500,
          unitCostExact: '1500.0000',
          isActive: false,
          sortOrder: 2,
        },
      ]),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/products/7/custom-components?isActive=false')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

    expect(res.status).toBe(200);
    expect(repo.findCustomComponents).toHaveBeenCalledWith({ productId: '7', isActive: false });
    expect(res.body.data.components[0].ingredientId).toBeNull();
    expect(res.body.data.components[0].unitCostExact).toBe('2500.7500');
    expect(res.body.data.components[1].isActive).toBe(false);
  });

  it('calculates baseHpp with and without date, returning explicit base scope and exact string', async () => {
    const repo = {
      findProductById: vi.fn().mockResolvedValue({ id: '1', hppMethod: 'FIXED' }),
      calculateBaseHpp: vi.fn().mockResolvedValue({
        baseHpp: 5200.5,
        baseHppExact: '5200.50',
      }),
    };

    const app = buildTestApp(repo);
    const withDate = await request(app)
      .get('/api/v1/products/1/hpp?date=2026-12-10')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

    expect(withDate.status).toBe(200);
    expect(withDate.body).toEqual({
      success: true,
      data: {
        productId: '1',
        hppMethod: 'FIXED',
        effectiveDate: '2026-12-10',
        hppScope: 'BASE_INGREDIENTS_ONLY',
        isFinalHpp: false,
        baseHpp: 5200.5,
        baseHppExact: '5200.50',
      },
    });
    expect(typeof withDate.body.data.baseHppExact).toBe('string');

    const withoutDate = await request(app)
      .get('/api/v1/products/1/hpp')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);
    expect(withoutDate.status).toBe(200);
    expect(withoutDate.body.data.effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(repo.calculateBaseHpp).toHaveBeenLastCalledWith('1', withoutDate.body.data.effectiveDate);
  });

  it('handles PostgreSQL P0001 from fn_get_product_base_hpp cleanly without exposing SQL internals', async () => {
    const pgErr = Object.assign(new Error('Ada bahan resep produk ID 1 yang tidak aktif'), {
      code: 'P0001',
    });
    const repo = {
      findProductById: vi.fn().mockResolvedValue({ id: '1', hppMethod: 'FIXED' }),
      calculateBaseHpp: vi.fn().mockRejectedValue(pgErr),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/products/1/hpp?date=2026-12-10')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

    expect(res.status).toBe(422);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'ERR_HPP_001',
        message: 'Active recipe has missing details or inactive ingredients',
      },
    });
  });

  it('blocks KASIR (403 ERR_AUTH_002) across all 4 endpoints and validates IDs and calendar dates', async () => {
    const repo = {
      findProductById: vi.fn(),
      findRecipesByProductId: vi.fn(),
      findRecipeById: vi.fn(),
      findCustomComponents: vi.fn(),
      calculateBaseHpp: vi.fn(),
    };
    const app = buildTestApp(repo);
    const kasirToken = makeToken('KASIR');

    for (const url of [
      '/api/v1/products/1/recipes',
      '/api/v1/products/1/recipes/10',
      '/api/v1/products/1/custom-components',
      '/api/v1/products/1/hpp',
    ]) {
      const res = await request(app).get(url).set('Authorization', `Bearer ${kasirToken}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ERR_AUTH_002');
    }

    const adminToken = makeToken('ADMIN_PUSAT');
    for (const badUrl of [
      '/api/v1/products/abc/recipes',
      '/api/v1/products/1/recipes/abc',
      '/api/v1/products/1/hpp?date=2026-02-30',
      '/api/v1/products/1/hpp?date=not-a-date',
      '/api/v1/products/1/custom-components?isActive=yes',
    ]) {
      const res = await request(app).get(badUrl).set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('ERR_VAL_001');
    }
  });

  it('treats /api/v1/products/hpp as invalid :id without executing legacy prototype query', async () => {
    const reportsRepo = {
      getProductsHpp: vi.fn(),
    };

    const app = buildTestApp({}, reportsRepo);
    const res = await request(app)
      .get('/api/v1/products/hpp')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ERR_VAL_001');
    expect(reportsRepo.getProductsHpp).not.toHaveBeenCalled();
  });

  it('Phase 5.16.2: updates batch packaging/operational cost, rejects negative cost & KASIR, and returns final HPP breakdown', async () => {
    const repo = {
      findProductById: vi.fn().mockResolvedValue({ id: '1', hppMethod: 'FIXED' }),
      updateRecipeOverheadCosts: vi.fn().mockResolvedValue({
        id: '10',
        productId: '1',
        version: 1,
        yieldQuantity: 10,
        yieldQuantityExact: '10.000',
        yieldUnit: 'pcs',
        batchPackagingCost: 5000,
        batchPackagingCostExact: '5000.00',
        batchOperationalCost: 3000,
        batchOperationalCostExact: '3000.00',
        effectiveFrom: '2026-12-01',
        effectiveUntil: null,
        isActive: true,
      }),
      calculateBaseHpp: vi.fn().mockResolvedValue({
        baseHpp: 5000,
        baseHppExact: '5000.00',
        packagingHpp: 500,
        packagingHppExact: '500.00',
        operationalHpp: 300,
        operationalHppExact: '300.00',
        finalHpp: 5800,
        finalHppExact: '5800.00',
        batchPackagingCostExact: '5000.00',
        batchOperationalCostExact: '3000.00',
        yieldQuantityExact: '10.000',
      }),
    };

    const app = buildTestApp(repo);

    const kasirRes = await request(app)
      .patch('/api/v1/products/1/recipes/10')
      .set('Authorization', `Bearer ${makeToken('KASIR')}`)
      .send({ batchPackagingCost: '5000.00', batchOperationalCost: '3000.00' });
    expect(kasirRes.status).toBe(403);

    const negRes = await request(app)
      .patch('/api/v1/products/1/recipes/10')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`)
      .send({ batchPackagingCost: -100 });
    expect(negRes.status).toBe(400);

    const patchRes = await request(app)
      .patch('/api/v1/products/1/recipes/10')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`)
      .send({ batchPackagingCost: '5000.00', batchOperationalCost: '3000.00' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.batchPackagingCostExact).toBe('5000.00');
    expect(patchRes.body.data.batchOperationalCostExact).toBe('3000.00');

    const hppRes = await request(app)
      .get('/api/v1/products/1/hpp?date=2026-12-15')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);
    expect(hppRes.status).toBe(200);
    expect(hppRes.body.data.isFinalHpp).toBe(true);
    expect(hppRes.body.data.hppScope).toBe('FINAL_PER_UNIT_FIXED');
    expect(hppRes.body.data.packagingHppExact).toBe('500.00');
    expect(hppRes.body.data.operationalHppExact).toBe('300.00');
    expect(hppRes.body.data.finalHppExact).toBe('5800.00');
  });
});
