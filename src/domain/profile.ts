export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  avatarUri: string | null;
  bankName: string;
  bankPhone: string;
  trustedContactName: string;
  trustedContactPhone: string;
  familyCodeword: string;
}

export const defaultProfile: UserProfile = {
  name: "",
  email: "",
  phone: "",
  avatarUri: null,
  bankName: "",
  bankPhone: "",
  trustedContactName: "",
  trustedContactPhone: "",
  familyCodeword: "",
};
