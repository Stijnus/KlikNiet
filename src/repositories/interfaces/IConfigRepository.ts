import type { AppConfig } from "../../domain/config";

export interface IConfigRepository {
  getConfig(): Promise<AppConfig>;
}
