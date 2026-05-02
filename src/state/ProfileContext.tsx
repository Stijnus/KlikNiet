import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from "react";
import type { UserProfile } from "../domain/profile";
import { defaultProfile } from "../domain/profile";
import { profileRepository } from "../repositories/factory";

type ProfileContextValue = {
  profile: UserProfile;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue>({
  profile: defaultProfile,
  updateProfile: async () => {},
});

export function ProfileProvider({ children }: PropsWithChildren) {
  const [profile, setProfile] = useState<UserProfile>(defaultProfile);

  useEffect(() => {
    profileRepository.getProfile().then((loaded) => {
      setProfile(loaded);
    }).catch(() => {
      // defaultProfile already set as initial state
    });
  }, []);

  const updateProfile = useCallback(async (updates: Partial<UserProfile>) => {
    const updated = { ...profile, ...updates };
    await profileRepository.saveProfile(updated);
    setProfile(updated);
  }, [profile]);

  return (
    <ProfileContext.Provider value={{ profile, updateProfile }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile(): UserProfile {
  return useContext(ProfileContext).profile;
}

export function useUpdateProfile() {
  return useContext(ProfileContext).updateProfile;
}
