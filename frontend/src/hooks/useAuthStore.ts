import { useCallback, useEffect, useState } from 'react';
import { AuthSessionState, authStore } from '../data/authStore';

export function useAuthStore() {
  const [session, setSession] = useState<AuthSessionState>(() => authStore.getState());

  useEffect(() => {
    return authStore.subscribe(() => {
      setSession(authStore.getState());
    });
  }, []);

  const loginWithCredentials = useCallback((email: string, password: string) => {
    return authStore.loginWithCredentials(email, password);
  }, []);

  const refreshMe = useCallback(() => {
    return authStore.refreshMe();
  }, []);

  const logout = useCallback(() => {
    return authStore.logout();
  }, []);

  const user = session.user;
  const role = user?.role ?? null;
  const isAdminPusat = role === 'ADMIN_PUSAT';
  const isKasir = role === 'KASIR';
  const outlets = user?.outlets ?? [];
  const isOutletAdmin = isKasir && outlets.some((o) => Boolean(o.isOutletAdmin));

  return {
    isLoggedIn: session.isLoggedIn,
    isHydrating: session.isHydrating,
    sessionExpiredMessage: session.sessionExpiredMessage,
    session,
    user,
    role,
    isAdminPusat,
    isKasir,
    isOutletAdmin,
    outlets,
    loginWithCredentials,
    refreshMe,
    logout,
  };
}
