import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from "react";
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

function resolveLocale(language: AppConfig["language"]): SupportedLocale {
  if (language === "auto") {
    return detectLocale();
  }
  return language;
}

export function ConfigProvider({ children }: PropsWithChildren) {
  const [config, setConfig] = useState<AppConfig>(defaultConfig);
  const [hydrated, setHydrated] = useState(false);
  const userUpdates = useRef<Partial<AppConfig>>({});

  useEffect(() => {
    let active = true;
    const apply = (loaded: AppConfig) => {
      if (!active) return;
      setConfig({ ...loaded, ...userUpdates.current });
      setHydrated(true);
    };
    configRepo.getConfig(apply).then(apply).catch(() => {
      if (active) setHydrated(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    void setLocale(resolveLocale(config.language));
  }, [config.language]);

  const updateConfig = useCallback(async (updates: Partial<AppConfig>) => {
    const country = updates.country ?? config.country;
    const changes = {
      ...updates,
      ...(updates.country
        ? {
            trustedDomains: getDefaultTrustedDomains(country),
            emergencyContacts: getDefaultEmergencyContacts(country),
          }
        : {}),
    };
    await configRepo.saveConfig({ ...config, ...changes });
    userUpdates.current = { ...userUpdates.current, ...changes };
    setConfig((current) => ({ ...current, ...changes }));
  }, [config]);

  return (
    <ConfigContext.Provider value={{ config, updateConfig }}>
      {hydrated ? children : null}
    </ConfigContext.Provider>
  );
}

export function useConfig(): AppConfig {
  return useContext(ConfigContext).config;
}

export function useUpdateConfig() {
  return useContext(ConfigContext).updateConfig;
}
