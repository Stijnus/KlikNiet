import type { AlertItem } from "../../domain/scan";
import type { CountryCode } from "../../domain/country";

export interface IAlertRepository {
  getAlerts(country: CountryCode): Promise<AlertItem[]>;
}
