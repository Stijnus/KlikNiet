import AsyncStorage from "@react-native-async-storage/async-storage";
import type { UserProfile } from "../../domain/profile";
import { defaultProfile } from "../../domain/profile";
import type { IProfileRepository } from "../interfaces/IProfileRepository";

const STORAGE_KEY = "@klikniet/profile";

export class LocalProfileRepository implements IProfileRepository {
  async getProfile(): Promise<UserProfile> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserProfile>;
        return { ...defaultProfile, ...parsed };
      }
    } catch {
      // unreadable — use default
    }
    return defaultProfile;
  }

  async saveProfile(profile: UserProfile): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  }
}
