import type { IAlertRepository } from "./interfaces/IAlertRepository";
import type { IConfigRepository } from "./interfaces/IConfigRepository";
import type { IProfileRepository } from "./interfaces/IProfileRepository";
import { LocalAlertRepository } from "./local/alerts";
import { LocalConfigRepository } from "./local/config";
import { LocalProfileRepository } from "./local/profile";
import { RemoteAlertRepository } from "./remote/alerts";
import { RemoteConfigRepository } from "./remote/config";
import {
  CountryAlertRepository,
  FraudehelpdeskAlertRepository,
  GovcertLuAlertRepository,
  SafeonwebAlertRepository,
} from "./safeonweb-rss";

const useRemote = process.env.EXPO_PUBLIC_USE_REMOTE === "true";

export const alertRepository: IAlertRepository = useRemote
  ? new RemoteAlertRepository()
  : new CountryAlertRepository(
      {
        BE: new SafeonwebAlertRepository(),
        NL: new FraudehelpdeskAlertRepository(),
        LU: new GovcertLuAlertRepository(),
      },
      new LocalAlertRepository(),
    );

export const configRepository: IConfigRepository = useRemote
  ? new RemoteConfigRepository()
  : new LocalConfigRepository();

export const profileRepository: IProfileRepository = new LocalProfileRepository();
