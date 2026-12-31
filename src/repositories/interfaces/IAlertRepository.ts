import type { AlertItem } from "../../domain/scan";
import type { CountryCode } from "../../domain/country";
import type { SupportedLocale } from "../../i18n/types";

export interface IAlertRepository {
  getAlerts(country: CountryCode, locale?: SupportedLocale): Promise<AlertItem[]>;
}
