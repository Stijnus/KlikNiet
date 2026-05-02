export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  avatarUri: string | null;
}

export const defaultProfile: UserProfile = {
  name: "",
  email: "",
  phone: "",
  avatarUri: null,
};
