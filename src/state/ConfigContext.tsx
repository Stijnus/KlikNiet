import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from "react";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import {
  getDefaultEmergencyContacts,
  getDefaultTrustedDomains,
} from "../domain/country";
import { configRepo } from "../repositories/config";
import { setLocale, detectLocale } from "../i18n/index";
import type { SupportedLocale } from "../i18n/types";

type ConfigContextValue = {
  config: AppConfig;
  updateConfig: (updates: Partial<AppConfig>) => Promise<void>;
};

const ConfigContext = createContext<ConfigContextValue>({
  config: defaultConfig,
  updateConfig: async () => {},
});

function resolveLocale(config: AppConfig): SupportedLocale {
  if (config.language === "auto") {
    return detectLocale();
  }
  return config.language;
}

export function ConfigProvider({ children }: PropsWithChildren) {
  const [config, setConfig] = useState<AppConfig>(defaultConfig);

  useEffect(() => {
    void setLocale(resolveLocale(defaultConfig));
    configRepo.getConfig().then((loaded) => {
      setConfig(loaded);
      void setLocale(resolveLocale(loaded));
    }).catch(() => {
      // defaultConfig already set as initial state
    });
  }, []);

  const updateConfig = useCallback(async (updates: Partial<AppConfig>) => {
    const country = updates.country ?? config.country;
    const updated = {
      ...config,
      ...updates,
      ...(updates.country
        ? {
            trustedDomains: getDefaultTrustedDomains(country),
            emergencyContacts: getDefaultEmergencyContacts(country),
          }
        : {}),
    };
    await configRepo.saveConfig(updated);
    setConfig(updated);
    void setLocale(resolveLocale(updated));
  }, [config]);

  return (
    <ConfigContext.Provider value={{ config, updateConfig }}>
      {children}
    </ConfigContext.Provider>
  );
}

export function useConfig(): AppConfig {
  return useContext(ConfigContext).config;
}

export function useUpdateConfig() {
  return useContext(ConfigContext).updateConfig;
}
