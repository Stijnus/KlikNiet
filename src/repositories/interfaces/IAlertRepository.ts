import type { AlertItem } from "../../domain/scan";

export interface IAlertRepository {
  getAlerts(): Promise<AlertItem[]>;
}
