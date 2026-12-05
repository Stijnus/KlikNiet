import type { AppConfig } from "../../domain/config";

export interface IConfigRepository {
  getConfig(onLocalConfig?: (config: AppConfig) => void): Promise<AppConfig>;
  saveConfig(config: AppConfig): Promise<void>;
}
