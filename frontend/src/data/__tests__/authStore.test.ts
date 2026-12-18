import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AuthStore } from '../authStore.ts';

describe('Phase 5.29.7.6.6: AuthStore logout analytics session revocation', () => {
  it('calls revokeAnalyticsSession for ADMIN_PUSAT before clearing local state and avoids duplicate calls', async () => {
    let revokeCalls = 0;
    let resolveRevoke: (() => void) | undefined;
    const store = new AuthStore({
      skipInit: true,
      revokeAnalyticsSession: () => {
        revokeCalls += 1;
        return new Promise<void>((resolve) => {
          resolveRevoke = resolve;
        });
      },
    });

    store.setAuthenticatedSessionForTest({
      isLoggedIn: true,
      user: {
        id: '1',
        name: 'Admin Pusat',
        email: 'admin@test.invalid',
        role: 'ADMIN_PUSAT',
        roleName: 'Admin Pusat',
        outlets: [],
      },
      token: 'jwt-token-placeholder',
      isHydrating: false,
      sessionExpiredMessage: null,
    });

    const p1 = store.logout();
    const p2 = store.logout();
    assert.equal(revokeCalls, 1);
    assert.equal(store.getState().isLoggedIn, true);
    resolveRevoke?.();

    const [s1, s2] = await Promise.all([p1, p2]);
    assert.equal(s1.isLoggedIn, false);
    assert.equal(s2.isLoggedIn, false);
    assert.equal(s1.token, null);
    assert.equal(s1.user, null);
  });

  it('still completes local logout when revokeAnalyticsSession fails', async () => {
    const store = new AuthStore({
      skipInit: true,
      revokeAnalyticsSession: async () => {
        throw new Error('Network error');
      },
    });

    store.setAuthenticatedSessionForTest({
      isLoggedIn: true,
      user: {
        id: '1',
        name: 'Admin Pusat',
        email: 'admin@test.invalid',
        role: 'ADMIN_PUSAT',
        roleName: 'Admin Pusat',
        outlets: [],
      },
      token: 'jwt-token-placeholder',
      isHydrating: false,
      sessionExpiredMessage: null,
    });

    const finalState = await store.logout();
    assert.equal(finalState.isLoggedIn, false);
    assert.equal(finalState.token, null);
    assert.equal(finalState.user, null);
  });

  it('does not call revokeAnalyticsSession for KASIR or when already logged out', async () => {
    let revokeCalls = 0;
    const store = new AuthStore({
      skipInit: true,
      revokeAnalyticsSession: async () => {
        revokeCalls += 1;
      },
    });

    await store.logout();
    assert.equal(revokeCalls, 0);

    store.setAuthenticatedSessionForTest({
      isLoggedIn: true,
      user: {
        id: '2',
        name: 'Kasir',
        email: 'kasir@test.invalid',
        role: 'KASIR',
        roleName: 'Kasir',
        outlets: [],
      },
      token: 'jwt-kasir',
      isHydrating: false,
      sessionExpiredMessage: null,
    });

    const state = await store.logout();
    assert.equal(state.isLoggedIn, false);
    assert.equal(revokeCalls, 0);
  });
});
