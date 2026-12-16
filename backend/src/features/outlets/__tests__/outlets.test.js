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
    outletsDeps: { repo },
  });
}

describe('Phase 5.1: Outlets Read-Only API', () => {
  it('allows ADMIN_PUSAT to list all outlets with BIGINT string IDs and query filters', async () => {
    const repo = {
      findOutlets: vi.fn().mockResolvedValue([
        {
          id: '1',
          code: 'PUSAT',
          name: 'Warung Jajanan Kiyaku',
          outletType: 'CENTRAL',
          address: null,
          isActive: true,
        },
        {
          id: '9007199254740993',
          code: 'CFD-IBRAHIM-ADJIE',
          name: 'CFD Jl. Ibrahim Adjie',
          outletType: 'BRANCH',
          address: 'Jl. Ibrahim Adjie',
          isActive: true,
        },
      ]),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/outlets?isActive=true&outletType=BRANCH')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

    expect(res.status).toBe(200);
    expect(repo.findOutlets).toHaveBeenCalledWith({
      role: 'ADMIN_PUSAT',
      userId: '9007199254740993',
      isActive: true,
      outletType: 'BRANCH',
    });
    expect(res.body.data).toHaveLength(2);
    expect(typeof res.body.data[1].id).toBe('string');
    expect(res.body.data[1].id).toBe('9007199254740993');
  });

  it('scopes KASIR outlet list to authenticated userId and ignores any extra query params', async () => {
    const repo = {
      findOutlets: vi.fn().mockResolvedValue([
        {
          id: '2',
          code: 'CFD-IBRAHIM-ADJIE',
          name: 'CFD Jl. Ibrahim Adjie',
          outletType: 'BRANCH',
          address: null,
          isActive: true,
        },
      ]),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/outlets?isActive=false')
      .set('Authorization', `Bearer ${makeToken('KASIR', '22', ['2'])}`);

    expect(res.status).toBe(200);
    expect(repo.findOutlets).toHaveBeenCalledWith({
      role: 'KASIR',
      userId: '22',
      isActive: false,
      outletType: undefined,
    });

    const badParam = await request(app)
      .get('/api/v1/outlets?userId=1')
      .set('Authorization', `Bearer ${makeToken('KASIR', '22', ['2'])}`);
    expect(badParam.status).toBe(400);
    expect(badParam.body.error.code).toBe('ERR_VAL_001');
  });

  it('returns outlet detail when found and authorized', async () => {
    const repo = {
      findOutletById: vi.fn().mockResolvedValue({
        id: '1',
        code: 'PUSAT',
        name: 'Warung Jajanan Kiyaku',
        outletType: 'CENTRAL',
        address: 'Garut',
        isActive: true,
      }),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/outlets/1')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        id: '1',
        code: 'PUSAT',
        name: 'Warung Jajanan Kiyaku',
        outletType: 'CENTRAL',
        address: 'Garut',
        isActive: true,
      },
    });
  });

  it('returns consistent 404 ERR_NOT_FOUND_001 when KASIR requests unassigned outlet or outlet is missing', async () => {
    const repo = {
      findOutletById: vi.fn().mockResolvedValue(null),
    };

    const app = buildTestApp(repo);
    const res = await request(app)
      .get('/api/v1/outlets/1')
      .set('Authorization', `Bearer ${makeToken('KASIR', '22', ['2'])}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ERR_NOT_FOUND_001');
    expect(repo.findOutletById).toHaveBeenCalledWith({
      outletId: '1',
      role: 'KASIR',
      userId: '22',
    });
  });

  it('rejects invalid outlet ID and invalid filter values (400 ERR_VAL_001)', async () => {
    const repo = { findOutlets: vi.fn(), findOutletById: vi.fn() };
    const app = buildTestApp(repo);
    const token = makeToken('ADMIN_PUSAT');

    const badId = await request(app).get('/api/v1/outlets/abc').set('Authorization', `Bearer ${token}`);
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('ERR_VAL_001');

    const badFilter = await request(app)
      .get('/api/v1/outlets?isActive=maybe&outletType=INVALID')
      .set('Authorization', `Bearer ${token}`);
    expect(badFilter.status).toBe(400);
    expect(badFilter.body.error.code).toBe('ERR_VAL_001');
  });
});
