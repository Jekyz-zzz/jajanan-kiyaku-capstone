import { useCallback, useEffect, useState } from 'react';
import { AuthSessionState, authStore } from '../data/authStore';

export function useAuthStore() {
  const [session, setSession] = useState<AuthSessionState>(() => authStore.getState());

  useEffect(() => {
    return authStore.subscribe(() => {
      setSession(authStore.getState());
    });
  }, []);

  const login = useCallback((email: string) => {
    return authStore.login(email);
  }, []);

  const logout = useCallback(() => {
    return authStore.logout();
  }, []);

  return {
    isLoggedIn: session.isLoggedIn,
    session,
    login,
    logout,
  };
}
