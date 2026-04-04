import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AppConfig } from "../../domain/config";
import { defaultConfig } from "../../domain/config";
import type { IConfigRepository } from "../interfaces/IConfigRepository";

const STORAGE_KEY = "@klikniet/config";

export class LocalConfigRepository implements IConfigRepository {
  async getConfig(): Promise<AppConfig> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        return { ...defaultConfig, ...(JSON.parse(raw) as Partial<AppConfig>) };
      }
    } catch {
      // unreadable — use default
    }
    return defaultConfig;
  }

  async saveConfig(config: AppConfig): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  }
}
