import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/auth.middleware.js';

const TEST_SECRET = 'test-jwt-secret-minimum-16-chars';

function makeToken(role = 'ADMIN_PUSAT') {
  return signAccessToken(
    {
      id: '1',
      name: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir Cabang',
      email: role === 'ADMIN_PUSAT' ? 'pusat@kiyaku.id' : 'kasir@kiyaku.id',
      role,
      roleName: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir',
      outlets: [{ id: '1' }],
    },
    { jwtSecret: TEST_SECRET }
  );
}

function buildTestApp(repo) {
  return createApp({
    checkDb: async () => {},
    authDeps: { jwtSecret: TEST_SECRET },
    ingredientsDeps: { repo },
  });
}

describe('Phase 5.1: Ingredients Read-Only API', () => {
  it('allows ADMIN_PUSAT to list ingredients with search, isActive, pagination, BIGINT string ID, and exact cost string', async () => {
    const repo = {
      findIngredients: vi.fn().mockResolvedValue({
        total: 1,
        rows: [
          {
            id: '9007199254740993',
            code: 'ING-AYAM',
            name: 'Daging Ayam Giling',
            unit: 'gram',
            latestUnitCost: 65.125,
            latestUnitCostExact: '65.1250',
            isActive: true,
          },
        ],
      }),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/ingredients?isActive=true&search=ayam&limit=10&offset=0')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

    expect(res.status).toBe(200);
    expect(repo.findIngredients).toHaveBeenCalledWith({
      isActive: true,
      search: 'ayam',
      limit: 10,
      offset: 0,
    });
    expect(res.body).toEqual({
      success: true,
      data: {
        items: [
          {
            id: '9007199254740993',
            code: 'ING-AYAM',
            name: 'Daging Ayam Giling',
            unit: 'gram',
            latestUnitCost: 65.125,
            latestUnitCostExact: '65.1250',
            isActive: true,
          },
        ],
        pagination: { total: 1, limit: 10, offset: 0 },
      },
    });
    expect(typeof res.body.data.items[0].id).toBe('string');
    expect(typeof res.body.data.items[0].latestUnitCostExact).toBe('string');
  });

  it('returns ingredient detail by BIGINT ID for ADMIN_PUSAT', async () => {
    const repo = {
      findIngredientById: vi.fn().mockResolvedValue({
        id: '12',
        code: 'ING-KEJU',
        name: 'Keju Mozzarella',
        unit: 'gram',
        latestUnitCost: 145.5,
        latestUnitCostExact: '145.5000',
        isActive: true,
      }),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/ingredients/12')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      id: '12',
      code: 'ING-KEJU',
      name: 'Keju Mozzarella',
      unit: 'gram',
      latestUnitCost: 145.5,
      latestUnitCostExact: '145.5000',
      isActive: true,
    });
  });

  it('returns 404 ERR_NOT_FOUND_001 when ingredient does not exist', async () => {
    const repo = { findIngredientById: vi.fn().mockResolvedValue(null) };
    const app = buildTestApp(repo);

    const res = await request(app)
      .get('/api/v1/ingredients/9999')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ERR_NOT_FOUND_001');
  });

  it('blocks KASIR with 403 ERR_AUTH_002 on list and detail endpoints', async () => {
    const repo = { findIngredients: vi.fn(), findIngredientById: vi.fn() };
    const app = buildTestApp(repo);
    const token = makeToken('KASIR');

    const listRes = await request(app).get('/api/v1/ingredients').set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(403);
    expect(listRes.body.error.code).toBe('ERR_AUTH_002');

    const detailRes = await request(app).get('/api/v1/ingredients/1').set('Authorization', `Bearer ${token}`);
    expect(detailRes.status).toBe(403);
    expect(detailRes.body.error.code).toBe('ERR_AUTH_002');

    expect(repo.findIngredients).not.toHaveBeenCalled();
    expect(repo.findIngredientById).not.toHaveBeenCalled();
  });

  it('rejects invalid ingredient ID and invalid pagination bounds (400 ERR_VAL_001)', async () => {
    const repo = { findIngredients: vi.fn(), findIngredientById: vi.fn() };
    const app = buildTestApp(repo);
    const token = makeToken('ADMIN_PUSAT');

    const badUrls = [
      '/api/v1/ingredients/invalid-id',
      '/api/v1/ingredients?limit=101',
      '/api/v1/ingredients?limit=0',
      '/api/v1/ingredients?offset=-1',
      '/api/v1/ingredients?isActive=yes',
    ];

    for (const url of badUrls) {
      const res = await request(app).get(url).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('ERR_VAL_001');
    }
  });
});
