import type { UserProfile } from "../../domain/profile";

export interface IProfileRepository {
  getProfile(): Promise<UserProfile>;
  saveProfile(profile: UserProfile): Promise<void>;
}
