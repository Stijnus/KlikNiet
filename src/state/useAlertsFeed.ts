import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

import type { AlertItem } from "../domain/scan";
import { useLocale } from "../i18n/index";
import { alertRepo, subscribeToAlerts } from "../repositories/alerts";
import { useConfig } from "./ConfigContext";

export type AlertsFeedStatus = "loading" | "ready" | "error";

export type AlertsFeedResult = {
  alerts: AlertItem[];
  status: AlertsFeedStatus;
  refresh: () => Promise<void>;
};

const FEED_REFRESH_INTERVAL_MS = 5 * 60_000;
const EMPTY_ALERTS: AlertItem[] = [];

type FeedSnapshot = {
  feedKey: string;
  alerts: AlertItem[];
  status: AlertsFeedStatus;
};

export function useAlertsFeed(): AlertsFeedResult {
  const config = useConfig();
  const locale = useLocale();
  const country = config.country;
  const feedKey = `${country}:${locale}`;
  const currentFeedKey = useRef(feedKey);
  currentFeedKey.current = feedKey;
  const requestId = useRef(0);
  const [snapshot, setSnapshot] = useState<FeedSnapshot>({
    feedKey,
    alerts: [],
    status: "loading",
  });

  const refresh = useCallback(async () => {
    const requestKey = `${country}:${locale}`;
    const request = ++requestId.current;
    setSnapshot((previous) =>
      previous.feedKey === requestKey
        ? previous
        : { feedKey: requestKey, alerts: [], status: "loading" },
    );
    try {
      const alerts = await alertRepo.getAlerts(country, locale);
      if (requestId.current !== request || currentFeedKey.current !== requestKey) return;
      setSnapshot({ feedKey: requestKey, alerts, status: "ready" });
    } catch {
      if (requestId.current !== request || currentFeedKey.current !== requestKey) return;
      setSnapshot((previous) => ({
        feedKey: requestKey,
        alerts: previous.feedKey === requestKey ? previous.alerts : [],
        status: "error",
      }));
    }
  }, [country, locale]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void refresh();
      const unsubscribe = subscribeToAlerts(country, () => {
        if (active) void refresh();
      });
      const interval = setInterval(() => {
        if (active) void refresh();
      }, FEED_REFRESH_INTERVAL_MS);
      const subscription = AppState.addEventListener("change", (state) => {
        if (active && state === "active") void refresh();
      });
      return () => {
        active = false;
        requestId.current += 1;
        unsubscribe();
        clearInterval(interval);
        subscription.remove();
      };
    }, [country, refresh]),
  );

  const matchesCurrentFeed = snapshot.feedKey === feedKey;
  const alerts = matchesCurrentFeed ? snapshot.alerts : EMPTY_ALERTS;
  const status: AlertsFeedStatus = matchesCurrentFeed ? snapshot.status : "loading";

  return { alerts, status, refresh };
}
