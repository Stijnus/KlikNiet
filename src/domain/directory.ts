import type { CountryCode } from "./country";

export const DIRECTORY_CATEGORIES = [
  "bank",
  "government",
  "city",
  "delivery",
  "telecom",
  "energy",
  "health",
  "other",
] as const;

export type DirectoryCategory = (typeof DIRECTORY_CATEGORIES)[number];

export interface DirectoryOrganization {
  id: string;
  name: string;
  country: CountryCode;
  category: DirectoryCategory;
  officialDomain: string;
  officialUrl: string;
  phone?: string;
  phoneLabel?: string;
  phishingUrl?: string;
  aliases?: string[];
  /** Keywords used to link live alerts to this organization. */
  alertKeywords: string[];
}
