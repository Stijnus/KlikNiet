import { createContext, useContext, useEffect, useState, type PropsWithChildren } from "react";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { configRepo } from "../repositories/config";

const ConfigContext = createContext<AppConfig>(defaultConfig);

export function ConfigProvider({ children }: PropsWithChildren) {
  const [config, setConfig] = useState<AppConfig>(defaultConfig);

  useEffect(() => {
    configRepo.getConfig().then(setConfig).catch(() => {
      // defaultConfig already set as initial state
    });
  }, []);

  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>;
}

export function useConfig(): AppConfig {
  return useContext(ConfigContext);
}
