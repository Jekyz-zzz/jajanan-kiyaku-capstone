import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../app.js';

const TEST_SECRET = 'test-jwt-secret-minimum-16-chars';

async function buildTestApp() {
  const pusatHash = await bcrypt.hash('pusat-pass-123', 10);
  const kasirHash = await bcrypt.hash('kasir-pass-123', 10);

  const users = new Map([
    [
      'pusat@kiyaku.id',
      {
        id: '9007199254740993',
        roleId: '1',
        name: 'Siti Rahmawati',
        email: 'pusat@kiyaku.id',
        passwordHash: pusatHash,
        isActive: true,
        roleCode: 'ADMIN_PUSAT',
        roleName: 'Admin Pusat',
      },
    ],
    [
      'kasir@kiyaku.id',
      {
        id: '2',
        roleId: '2',
        name: 'Dimas Pratama',
        email: 'kasir@kiyaku.id',
        passwordHash: kasirHash,
        isActive: true,
        roleCode: 'KASIR',
        roleName: 'Kasir',
      },
    ],
    [
      'inactive@kiyaku.id',
      {
        id: '3',
        roleId: '2',
        name: 'Akun Nonaktif',
        email: 'inactive@kiyaku.id',
        passwordHash: kasirHash,
        isActive: false,
        roleCode: 'KASIR',
        roleName: 'Kasir',
      },
    ],
    [
      'badrole@kiyaku.id',
      {
        id: '4',
        roleId: '99',
        name: 'Role Tidak Valid',
        email: 'badrole@kiyaku.id',
        passwordHash: kasirHash,
        isActive: true,
        roleCode: 'GUEST',
        roleName: 'Guest',
      },
    ],
  ]);

  const userOutlets = new Map([
    [
      '9007199254740993',
      [
        { id: '1', code: 'PUSAT', name: 'Warung Jajanan Kiyaku', outletType: 'CENTRAL' },
        { id: '2', code: 'CFD-IBRAHIM-ADJIE', name: 'CFD Jl. Ibrahim Adjie', outletType: 'BRANCH' },
        { id: '3', code: 'CFD-KERKOF-1', name: 'CFD Kerkof 1', outletType: 'BRANCH' },
      ],
    ],
    [
      '2',
      [
        { id: '2', code: 'CFD-IBRAHIM-ADJIE', name: 'CFD Jl. Ibrahim Adjie', outletType: 'BRANCH' },
        { id: '4', code: 'CFD-KERKOF-2', name: 'CFD Kerkof 2', outletType: 'BRANCH' },
      ],
    ],
  ]);

  return createApp({
    checkDb: async () => {},
    authDeps: {
      findUserByEmail: async (email) => users.get(email.toLowerCase()) ?? null,
      findUserOutlets: async (userId) => userOutlets.get(String(userId)) ?? [],
      jwtSecret: TEST_SECRET,
    },
  });
}

describe('Phase 3: Authentication & RBAC (kiyaku_db.sql)', () => {
  it('logs in ADMIN_PUSAT with valid email, preserves BIGINT string ID & multiple outlets, and omits passwordHash', async () => {
    const app = await buildTestApp();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'PUSAT@kiyaku.id', password: 'pusat-pass-123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTypeOf('string');
    expect(res.body.data.user).toEqual({
      id: '9007199254740993',
      name: 'Siti Rahmawati',
      email: 'pusat@kiyaku.id',
      role: 'ADMIN_PUSAT',
      roleName: 'Admin Pusat',
      isActive: true,
      outlets: [
        { id: '1', code: 'PUSAT', name: 'Warung Jajanan Kiyaku', outletType: 'CENTRAL' },
        { id: '2', code: 'CFD-IBRAHIM-ADJIE', name: 'CFD Jl. Ibrahim Adjie', outletType: 'BRANCH' },
        { id: '3', code: 'CFD-KERKOF-1', name: 'CFD Kerkof 1', outletType: 'BRANCH' },
      ],
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects login when email is not found (401 ERR_AUTH_001)', async () => {
    const app = await buildTestApp();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'unknown@kiyaku.id', password: 'pusat-pass-123' });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'ERR_AUTH_001',
        message: 'Invalid email or password',
      },
    });
  });

  it('rejects login with wrong password (401 ERR_AUTH_001)', async () => {
    const app = await buildTestApp();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'pusat@kiyaku.id', password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('ERR_AUTH_001');
  });

  it('rejects login for inactive user account (403 ERR_AUTH_002)', async () => {
    const app = await buildTestApp();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'inactive@kiyaku.id', password: 'kasir-pass-123' });

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'ERR_AUTH_002',
        message: 'User account is inactive',
      },
    });
  });

  it('rejects login when user has an invalid role not in roles constraint (403 ERR_AUTH_002)', async () => {
    const app = await buildTestApp();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'badrole@kiyaku.id', password: 'kasir-pass-123' });

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'ERR_AUTH_002',
        message: 'User role is not permitted',
      },
    });
  });

  it('rejects invalid payload format or unknown keys via Zod strict (400 ERR_VAL_001)', async () => {
    const app = await buildTestApp();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email', password: 'kasir-pass-123', extra: true });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ERR_VAL_001');
  });

  it('returns user profile & outletIds on /api/v1/auth/me with valid token for multi-outlet KASIR', async () => {
    const app = await buildTestApp();
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'kasir@kiyaku.id', password: 'kasir-pass-123' });

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        id: '2',
        name: 'Dimas Pratama',
        email: 'kasir@kiyaku.id',
        role: 'KASIR',
        roleName: 'Kasir',
        outletIds: ['2', '4'],
      },
    });
  });

  it('rejects missing, invalid, expired, or invalid-role JWT tokens on /api/v1/auth/me (401 ERR_AUTH_001)', async () => {
    const app = await buildTestApp();

    const noToken = await request(app).get('/api/v1/auth/me');
    expect(noToken.status).toBe(401);

    const badToken = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not.a.valid.jwt');
    expect(badToken.status).toBe(401);

    const expiredToken = jwt.sign(
      { sub: '2', email: 'kasir@kiyaku.id', role: 'KASIR', outletIds: ['2'] },
      TEST_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);

    const unknownRoleToken = jwt.sign(
      { sub: '2', email: 'kasir@kiyaku.id', role: 'UNKNOWN', outletIds: [] },
      TEST_SECRET,
      { expiresIn: '1h' }
    );
    const unknownRoleRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${unknownRoleToken}`);
    expect(unknownRoleRes.status).toBe(401);
  });
});
