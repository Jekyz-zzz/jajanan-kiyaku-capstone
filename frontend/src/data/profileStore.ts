export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  role: string;
  city: string;
  avatarUrl?: string;
  initials: string;
  compactMode: boolean;
}

const STORAGE_KEY = 'kiyaku_user_profile';

export const getInitials = (name: string): string => {
  if (!name || !name.trim()) return 'SR';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const DEFAULT_PROFILE: UserProfile = {
  name: 'Siti Rahmawati',
  email: 'jajanankiyaku@gmail.com',
  phone: '+62 812-9876-5432',
  role: 'Pemilik Jajanan Kiyaku',
  city: 'Garut',
  avatarUrl: '',
  initials: 'SR',
  compactMode: false,
};

class ProfileStore {
  private profile: UserProfile;
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.profile = this.loadFromStorage();
  }

  private loadFromStorage(): UserProfile {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_PROFILE,
          ...parsed,
          initials: parsed.initials || getInitials(parsed.name || DEFAULT_PROFILE.name),
        };
      }
    } catch {
      // Fallback on parse failure
    }
    return { ...DEFAULT_PROFILE };
  }

  private saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile));
    } catch {
      // Ignore storage errors
    }
  }

  public getProfile(): UserProfile {
    return { ...this.profile };
  }

  public updateProfile(updates: Partial<UserProfile>): UserProfile {
    const updatedName = updates.name !== undefined ? updates.name : this.profile.name;
    const computedInitials = updates.initials || getInitials(updatedName);

    this.profile = {
      ...this.profile,
      ...updates,
      initials: computedInitials,
    };

    this.saveToStorage();
    this.notify();
    return { ...this.profile };
  }

  public resetProfile(): UserProfile {
    this.profile = { ...DEFAULT_PROFILE };
    this.saveToStorage();
    this.notify();
    return { ...this.profile };
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }
}

export const profileStore = new ProfileStore();

