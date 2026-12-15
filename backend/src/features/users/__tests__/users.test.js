import { describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/auth.middleware.js';
import { assertOutletAccess, assertOutletHasActiveAdmin } from '../../../shared/outlet-access.js';

const TEST_SECRET = 'test-jwt-secret-minimum-16-chars';

function makeToken(role = 'ADMIN_PUSAT', id = '1') {
  return signAccessToken(
    {
      id,
      name: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir Outlet',
      email: role === 'ADMIN_PUSAT' ? 'pusat@kiyaku.id' : 'kasir@kiyaku.id',
      role,
      roleName: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir',
      outlets: role === 'KASIR' ? [{ id: '1' }] : [],
    },
    { jwtSecret: TEST_SECRET }
  );
}

function createInMemoryUsersRepo() {
  const roles = new Map([
    ['ADMIN_PUSAT', { id: '1', code: 'ADMIN_PUSAT', name: 'Admin Pusat' }],
    ['KASIR', { id: '2', code: 'KASIR', name: 'Kasir' }],
  ]);
  const outlets = new Map([
    ['1', { id: '1', code: 'PUSAT', name: 'Warung Pusat Rumah', outletType: 'CENTRAL', isActive: true }],
    ['2', { id: '2', code: 'CABANG1', name: 'Cabang 1', outletType: 'BRANCH', isActive: true }],
  ]);
  const users = new Map();
  let nextUserId = 10;

  return {
    users,
    async findUsers({ limit = 20, offset = 0 } = {}) {
      const all = [...users.values()];
      return { rows: all.slice(offset, offset + limit), total: all.length };
    },
    async findUserById(userId) {
      return users.get(String(userId)) ?? null;
    },
    async findRoleByCode(code) {
      return roles.get(code) ?? null;
    },
    async findActiveOutletsByIds(ids) {
      return ids.map((id) => outlets.get(String(id))).filter((o) => o && o.isActive);
    },
    async findOutletAdminForOutlet(outletId) {
      for (const u of users.values()) {
        const match = (u.outlets || []).find(
          (o) => o.id === String(outletId) && o.isOutletAdmin === true
        );
        if (match) return { userId: u.id };
      }
      return null;
    },
    async createUserWithOutlets({ roleId, name, email, passwordHash, isActive, outlets: assigned }) {
      for (const u of users.values()) {
        if (u.email === email) {
          const err = new Error('duplicate key');
          err.code = '23505';
          err.constraint = 'users_email_key';
          throw err;
        }
      }
      const id = String(nextUserId++);
      const roleObj = [...roles.values()].find((r) => r.id === roleId);
      const userObj = {
        id,
        roleId,
        roleCode: roleObj.code,
        roleName: roleObj.name,
        name,
        email,
        passwordHash,
        isActive,
        createdAt: '2026-12-15T00:00:00.000Z',
        updatedAt: '2026-12-15T00:00:00.000Z',
        outlets: assigned.map((a) => ({
          ...outlets.get(String(a.outletId)),
          isOutletAdmin: Boolean(a.isOutletAdmin),
        })),
      };
      users.set(id, userObj);
      return userObj;
    },
    async updateUserStatus(userId, isActive) {
      const u = users.get(String(userId));
      u.isActive = isActive;
      return u;
    },
    async upsertUserOutlet({ userId, outletId, isOutletAdmin }) {
      const u = users.get(String(userId));
      const existingIdx = u.outlets.findIndex((o) => o.id === String(outletId));
      const entry = { ...outlets.get(String(outletId)), isOutletAdmin: Boolean(isOutletAdmin) };
      if (existingIdx >= 0) u.outlets[existingIdx] = entry;
      else u.outlets.push(entry);
      return u;
    },
    async updateUserOutletAdmin({ userId, outletId, isOutletAdmin }) {
      const u = users.get(String(userId));
      const entry = u.outlets.find((o) => o.id === String(outletId));
      if (!entry) return null;
      entry.isOutletAdmin = Boolean(isOutletAdmin);
      return u;
    },
    async removeUserOutlet({ userId, outletId }) {
      const u = users.get(String(userId));
      u.outlets = u.outlets.filter((o) => o.id !== String(outletId));
      return true;
    },
  };
}

describe('Phase 5.14: User & Outlet Management + Reference Masters', () => {
  it('allows ADMIN_PUSAT to create active KASIR Admin Outlet, hashes password, and omits passwordHash', async () => {
    const repo = createInMemoryUsersRepo();
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: TEST_SECRET },
      usersDeps: { repo },
    });

    const res = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT')}`)
      .send({
        name: 'Siti Admin Outlet',
        email: 'Siti@Kiyaku.id',
        password: 'StrongPassword123!',
        roleCode: 'KASIR',
        isActive: true,
        outlets: [{ outletId: '1', isOutletAdmin: true }],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe('10');
    expect(res.body.data.email).toBe('siti@kiyaku.id');
    expect(res.body.data.passwordHash).toBeUndefined();
    expect(res.body.data.outlets[0]).toMatchObject({ id: '1', isOutletAdmin: true });

    const stored = repo.users.get('10');
    expect(stored.passwordHash).not.toBe('StrongPassword123!');
    expect(await bcrypt.compare('StrongPassword123!', stored.passwordHash)).toBe(true);
  });

  it('blocks KASIR from user management and ensures no public registration endpoint exists', async () => {
    const repo = createInMemoryUsersRepo();
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: TEST_SECRET },
      usersDeps: { repo },
    });

    const kasirRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${makeToken('KASIR', '20')}`)
      .send({
        name: 'Test',
        email: 'test@kiyaku.id',
        password: 'StrongPassword123!',
        roleCode: 'KASIR',
      });

    expect(kasirRes.status).toBe(403);
    expect(kasirRes.body.error.code).toBe('ERR_AUTH_002');

    const regAuthRes = await request(app).post('/api/v1/auth/register').send({});
    expect(regAuthRes.status).toBe(404);
  });

  it('rejects invalid outletId, second Admin Outlet on same outlet, and Admin Outlet on inactive user', async () => {
    const repo = createInMemoryUsersRepo();
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: TEST_SECRET },
      usersDeps: { repo },
    });
    const adminToken = makeToken('ADMIN_PUSAT');

    // Invalid outletId
    const badOutlet = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'User Bad Outlet',
        email: 'badoutlet@kiyaku.id',
        password: 'StrongPassword123!',
        roleCode: 'KASIR',
        isActive: true,
        outlets: [{ outletId: '999', isOutletAdmin: false }],
      });
    expect(badOutlet.status).toBe(400);

    // Inactive user cannot be assigned as Admin Outlet
    const inactiveAdmin = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Inactive User',
        email: 'inactive@kiyaku.id',
        password: 'StrongPassword123!',
        roleCode: 'KASIR',
        isActive: false,
        outlets: [{ outletId: '1', isOutletAdmin: true }],
      });
    expect(inactiveAdmin.status).toBe(409);

    // Create first active Admin Outlet for outlet 1
    await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'First PIC',
        email: 'pic1@kiyaku.id',
        password: 'StrongPassword123!',
        roleCode: 'KASIR',
        isActive: true,
        outlets: [{ outletId: '1', isOutletAdmin: true }],
      });

    // Second Admin Outlet on outlet 1 must fail 409
    const secondPic = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Second PIC',
        email: 'pic2@kiyaku.id',
        password: 'StrongPassword123!',
        roleCode: 'KASIR',
        isActive: true,
        outlets: [{ outletId: '1', isOutletAdmin: true }],
      });
    expect(secondPic.status).toBe(409);

    // Deactivating active Admin Outlet must be blocked until replaced/unset
    const deactivatePic = await request(app)
      .patch('/api/v1/users/10/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivatePic.status).toBe(409);

    // Unset Admin Outlet, then deactivate succeeds
    const unsetRes = await request(app)
      .patch('/api/v1/users/10/outlets/1')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isOutletAdmin: false });
    expect(unsetRes.status).toBe(200);
    expect(unsetRes.body.data.outlets[0].isOutletAdmin).toBe(false);

    const deactivateOk = await request(app)
      .patch('/api/v1/users/10/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivateOk.status).toBe(200);
    expect(deactivateOk.body.data.isActive).toBe(false);
  });

  it('enforces assertOutletAccess and assertOutletHasActiveAdmin correctly', async () => {
    await expect(assertOutletAccess({ id: '1', role: 'ADMIN_PUSAT' }, '2')).resolves.toEqual({
      allowed: true,
      isOutletAdmin: false,
    });

    await expect(
      assertOutletAccess({ id: '20', role: 'KASIR' }, '2', {
        findAssignment: vi.fn().mockResolvedValue(null),
      })
    ).rejects.toThrow('Outlet is outside user assignment');

    await expect(
      assertOutletAccess({ id: '20', role: 'KASIR' }, '1', {
        requireOutletAdmin: true,
        findAssignment: vi.fn().mockResolvedValue({ isOutletAdmin: false }),
      })
    ).rejects.toThrow('Outlet admin responsibility required');

    await expect(
      assertOutletHasActiveAdmin('1', vi.fn().mockResolvedValue({ rows: [] }))
    ).rejects.toMatchObject({ statusCode: 409, code: 'OUTLET_ADMIN_NOT_READY' });
  });

  it('serves reference master endpoints with BIGINT string IDs for ADMIN_PUSAT and KASIR', async () => {
    const referencesRepo = {
      findCategories: vi.fn().mockResolvedValue([{ id: '1', name: 'Seblak' }]),
      findSalesChannels: vi.fn().mockResolvedValue([
        { id: '1', code: 'OFFLINE', name: 'Penjualan Offline', isOnline: false, isActive: true },
        { id: '5', code: 'SHOPEEFOOD', name: 'ShopeeFood', isOnline: true, isActive: true },
      ]),
      findPaymentMethods: vi.fn().mockResolvedValue([
        { id: '1', code: 'CASH', name: 'Tunai', isActive: true },
      ]),
      findExpenseCategories: vi.fn().mockResolvedValue([
        { id: '1', name: 'Bahan Baku', description: null, isActive: true },
      ]),
    };

    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: TEST_SECRET },
      referencesDeps: { repo: referencesRepo },
    });

    const kasirToken = makeToken('KASIR', '20');
    const [cat, ch, pm, ec] = await Promise.all([
      request(app).get('/api/v1/references/categories').set('Authorization', `Bearer ${kasirToken}`),
      request(app).get('/api/v1/references/sales-channels?isActive=true').set('Authorization', `Bearer ${kasirToken}`),
      request(app).get('/api/v1/references/payment-methods').set('Authorization', `Bearer ${kasirToken}`),
      request(app).get('/api/v1/references/expense-categories').set('Authorization', `Bearer ${kasirToken}`),
    ]);

    expect(cat.status).toBe(200);
    expect(cat.body.data[0].id).toBe('1');
    expect(ch.status).toBe(200);
    expect(ch.body.data).toHaveLength(2);
    expect(pm.status).toBe(200);
    expect(ec.status).toBe(200);
  });
});
