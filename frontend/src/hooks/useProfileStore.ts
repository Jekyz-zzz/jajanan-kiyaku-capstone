import { useState, useEffect, useCallback } from 'react';
import { profileStore, UserProfile } from '../data/profileStore';

export const useProfileStore = () => {
  const [profile, setProfile] = useState<UserProfile>(() => profileStore.getProfile());

  useEffect(() => {
    const unsub = profileStore.subscribe(() => {
      setProfile(profileStore.getProfile());
    });
    return unsub;
  }, []);

  const updateProfile = useCallback((updates: Partial<UserProfile>) => {
    return profileStore.updateProfile(updates);
  }, []);

  const resetProfile = useCallback(() => {
    return profileStore.resetProfile();
  }, []);

  return {
    profile,
    updateProfile,
    resetProfile,
  };
};

