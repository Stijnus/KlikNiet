import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from "react";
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
  const latestProfile = useRef<UserProfile>(defaultProfile);
  const userUpdates = useRef<Partial<UserProfile>>({});

  useEffect(() => {
    let active = true;
    profileRepository.getProfile().then((loaded) => {
      if (!active) return;
      const merged = { ...loaded, ...userUpdates.current };
      latestProfile.current = merged;
      setProfile(merged);
    }).catch(() => {
      // defaultProfile already set as initial state
    });
    return () => { active = false; };
  }, []);

  const updateProfile = useCallback(async (updates: Partial<UserProfile>) => {
    const next = { ...latestProfile.current, ...updates };
    latestProfile.current = next;
    userUpdates.current = { ...userUpdates.current, ...updates };
    await profileRepository.saveProfile(next);
    setProfile(next);
  }, []);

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
