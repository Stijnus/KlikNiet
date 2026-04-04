import type { AppConfig } from "../../domain/config";

export interface IConfigRepository {
  getConfig(): Promise<AppConfig>;
  saveConfig(config: AppConfig): Promise<void>;
}
