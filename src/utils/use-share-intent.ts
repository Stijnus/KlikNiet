import { useEffect, useRef } from "react";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import type { MessageSource } from "../domain/scan";
import { classifyScanInput } from "../services/input-classifier";
import { useAppState } from "../state/app-state";

const VALID_SOURCES: MessageSource[] = ["sms", "whatsapp", "email", "messenger", "other"];

function parseMessageSource(raw: string | null): MessageSource | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase() as MessageSource;
  return VALID_SOURCES.includes(normalized) ? normalized : null;
}

/**
 * Parses query parameters using RFC-3986 percent decoding without converting '+' to space,
 * matching iOS URLComponents output so international phone numbers like "+32 470 ..." stay intact.
 */
function parseShareQueryParams(url: string): Map<string, string[]> | null {
  try {
    new URL(url);
  } catch {
    return null;
  }
  const queryStart = url.indexOf("?");
  if (queryStart === -1) return new Map();
  const hashStart = url.indexOf("#", queryStart + 1);
  const rawQuery = url.slice(queryStart + 1, hashStart === -1 ? undefined : hashStart);
  const params = new Map<string, string[]>();
  if (!rawQuery) return params;

  try {
    for (const segment of rawQuery.split("&")) {
      if (!segment) continue;
      const eqIndex = segment.indexOf("=");
      const rawKey = eqIndex === -1 ? segment : segment.slice(0, eqIndex);
      const rawValue = eqIndex === -1 ? "" : segment.slice(eqIndex + 1);
      const key = decodeURIComponent(rawKey);
      const value = decodeURIComponent(rawValue);
      const list = params.get(key);
      if (list) {
        list.push(value);
      } else {
        params.set(key, [value]);
      }
    }
  } catch {
    return null;
  }
  return params;
}

export function useShareIntent() {
  const {
    setLinkInput,
    setPhoneNumber,
    setMessageInput,
    setMessageSource,
    setEmailHeaderInput,
    setScreenshotAssetFromUri,
  } = useAppState();
  const lastHandled = useRef("");
  const didHandleInitialUrl = useRef(false);
  const handlersRef = useRef({
    setLinkInput,
    setPhoneNumber,
    setMessageInput,
    setMessageSource,
    setEmailHeaderInput,
    setScreenshotAssetFromUri,
  });
  handlersRef.current = {
    setLinkInput,
    setPhoneNumber,
    setMessageInput,
    setMessageSource,
    setEmailHeaderInput,
    setScreenshotAssetFromUri,
  };

  useEffect(() => {
    function handleSharedText(text: string, sourceHint: MessageSource | null = null) {
      if (!text.trim() || text === lastHandled.current) return;
      lastHandled.current = text;
      routeClassifiedText(text, sourceHint);
    }

    function routeClassifiedText(text: string, sourceHint: MessageSource | null = null) {
      const h = handlersRef.current;
      const classified = classifyScanInput(text);
      switch (classified.kind) {
        case "link":
          h.setLinkInput(classified.value);
          router.replace("/link-check");
          break;
        case "phone":
          h.setPhoneNumber(classified.value);
          router.replace("/number-check");
          break;
        case "email-header":
        case "eml":
          h.setEmailHeaderInput(text);
          router.replace("/email-header-check");
          break;
        case "whatsapp-export": {
          const source = sourceHint ?? "whatsapp";
          h.setMessageSource(source);
          h.setMessageInput(classified.combinedBody, source);
          router.replace("/message-check");
          break;
        }
        case "message": {
          const source = sourceHint ?? classified.suggestedSource;
          h.setMessageSource(source);
          h.setMessageInput(classified.value, source);
          router.replace("/message-check");
          break;
        }
      }
    }

    function handleUrl(url: string) {
      if (!url || url === lastHandled.current) return;
      const h = handlersRef.current;

      if (url.startsWith("klikniet://")) {
        // Decode once without turning '+' into spaces (iOS URLComponents leaves '+' unencoded).
        const params = parseShareQueryParams(url);
        if (!params) return;
        const read = (key: string) => {
          const values = params.get(key) ?? [];
          return values.length === 1 ? values[0] : null;
        };
        const sharedUrl = read("url");
        const sharedText = read("text");
        const sourceHint = parseMessageSource(read("source"));

        if (sharedUrl) {
          lastHandled.current = url;
          h.setLinkInput(sharedUrl);
          router.replace("/link-check");
          return;
        }

        if (sharedText) {
          lastHandled.current = url;
          routeClassifiedText(sharedText, sourceHint);
          return;
        }

        const imageUri = read("uri") ?? read("imageUri");
        if (imageUri) {
          lastHandled.current = url;
          void h.setScreenshotAssetFromUri(imageUri);
          router.replace("/screenshot-check");
          return;
        }
        return;
      }

      // Ignore Expo/Metro or other non-web deep links (e.g. exp://...).
      if (!/^https?:\/\//i.test(url)) return;
      handleSharedText(url);
    }

    const sub = Linking.addEventListener("url", (event) => {
      handleUrl(event.url);
    });

    if (!didHandleInitialUrl.current) {
      didHandleInitialUrl.current = true;

      Linking.getInitialURL()
        .then((url) => {
          if (url && url.startsWith("klikniet://")) {
            handleUrl(url);
          }
        })
        .catch(() => {});
    }

    return () => sub.remove();
  }, []);
}
