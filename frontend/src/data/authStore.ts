import {
  authApi,
  AuthUser,
  getStoredToken,
  registerUnauthorizedHandler,
  setStoredToken,
} from '../services/api';

const USER_STORAGE_KEY = 'kiyaku_auth_user';

export interface AuthSessionState {
  isLoggedIn: boolean;
  user: AuthUser | null;
  token: string | null;
  email?: string;
  loggedInAt?: string;
  isHydrating: boolean;
  sessionExpiredMessage: string | null;
}

class AuthStore {
  private state: AuthSessionState;
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.state = this.load();
    registerUnauthorizedHandler(() => {
      this.handleSessionExpired();
    });
    if (this.state.token) {
      void this.refreshMe();
    }
  }

  private load(): AuthSessionState {
    const token = getStoredToken();
    if (!token) {
      this.clearUserCache();
      return {
        isLoggedIn: false,
        user: null,
        token: null,
        isHydrating: false,
        sessionExpiredMessage: null,
      };
    }

    try {
      const rawUser = sessionStorage.getItem(USER_STORAGE_KEY);
      const parsedUser = rawUser ? (JSON.parse(rawUser) as AuthUser) : null;
      return {
        isLoggedIn: Boolean(parsedUser),
        user: parsedUser,
        token,
        email: parsedUser?.email,
        isHydrating: !parsedUser,
        sessionExpiredMessage: null,
      };
    } catch {
      return {
        isLoggedIn: false,
        user: null,
        token,
        isHydrating: true,
        sessionExpiredMessage: null,
      };
    }
  }

  private saveUserCache(user: AuthUser | null) {
    try {
      if (user) {
        sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      } else {
        sessionStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }

  private clearUserCache() {
    this.saveUserCache(null);
  }

  public getState(): AuthSessionState {
    return { ...this.state };
  }

  public async loginWithCredentials(email: string, password: string): Promise<AuthSessionState> {
    const { user, token } = await authApi.login(email.trim(), password);
    setStoredToken(token);
    this.saveUserCache(user);
    this.state = {
      isLoggedIn: true,
      user,
      token,
      email: user.email,
      loggedInAt: new Date().toISOString(),
      isHydrating: false,
      sessionExpiredMessage: null,
    };
    this.notify();
    return this.getState();
  }

  public async refreshMe(): Promise<AuthUser | null> {
    const token = getStoredToken();
    if (!token) {
      return null;
    }

    try {
      const user = await authApi.me();
      this.saveUserCache(user);
      this.state = {
        ...this.state,
        isLoggedIn: true,
        user,
        token,
        email: user.email,
        isHydrating: false,
        sessionExpiredMessage: null,
      };
      this.notify();
      return user;
    } catch {
      this.logout();
      return null;
    }
  }

  public handleSessionExpired(): AuthSessionState {
    setStoredToken(null);
    this.clearUserCache();
    this.state = {
      isLoggedIn: false,
      user: null,
      token: null,
      isHydrating: false,
      sessionExpiredMessage: 'Sesi Anda telah berakhir. Silakan login kembali.',
    };
    this.notify();
    return this.getState();
  }

  public logout(): AuthSessionState {
    setStoredToken(null);
    this.clearUserCache();
    this.state = {
      isLoggedIn: false,
      user: null,
      token: null,
      isHydrating: false,
      sessionExpiredMessage: null,
    };
    this.notify();
    return this.getState();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }
}

export const authStore = new AuthStore();
