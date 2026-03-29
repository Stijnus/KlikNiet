import type { AppConfig } from "../../domain/config";
import { defaultConfig } from "../../domain/config";
import type { IConfigRepository } from "../interfaces/IConfigRepository";

export class LocalConfigRepository implements IConfigRepository {
  async getConfig(): Promise<AppConfig> {
    return defaultConfig;
  }
}
