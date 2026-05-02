import { useEffect, useRef } from "react";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { useAppState } from "../src/state/app-state";

function looksLikeUrl(text: string): boolean {
  return /^(https?:\/\/|www\.|[a-z0-9.-]+\.(be|nl|com|org|net|eu|de|fr)([/?#]|$))/i.test(text.trim());
}

export function useShareIntent() {
  const { setLinkInput, setMessageInput, setScreenshotAssetFromUri } = useAppState();
  const lastHandled = useRef("");
  const didHandleInitialUrl = useRef(false);

  useEffect(() => {
    function handleSharedText(text: string) {
      if (!text.trim() || text === lastHandled.current) return;
      lastHandled.current = text;

      if (looksLikeUrl(text)) {
        setLinkInput(text);
        router.replace("/link-check");
      } else {
        setMessageInput(text);
        router.replace("/message-check");
      }
    }

    function handleUrl(url: string) {
      if (!url || url === lastHandled.current) return;

      if (url.startsWith("klikniet://")) {
        const parsed = Linking.parse(url);
        const params = (parsed.queryParams ?? {}) as Record<string, string>;

        if (params.url) {
          lastHandled.current = url;
          setLinkInput(params.url);
          router.replace("/link-check");
          return;
        }

        if (params.text) {
          lastHandled.current = url;
          if (looksLikeUrl(params.text)) {
            setLinkInput(params.text);
            router.replace("/link-check");
          } else {
            setMessageInput(params.text);
            router.replace("/message-check");
          }
          return;
        }

        if (params.uri || params.imageUri) {
          lastHandled.current = url;
          void setScreenshotAssetFromUri(params.uri ?? params.imageUri);
          router.replace("/screenshot-check");
          return;
        }
      }

      handleSharedText(url);
    }

    const sub = Linking.addEventListener("url", (event) => {
      handleUrl(event.url);
    });

    if (!didHandleInitialUrl.current) {
      didHandleInitialUrl.current = true;

      Linking.getInitialURL().then((url) => {
        if (url && url.startsWith("klikniet://")) {
          handleUrl(url);
        }
      });
    }

    return () => sub.remove();
  }, []);
}
