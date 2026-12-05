import { useEffect, useRef } from "react";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { useAppState } from "../state/app-state";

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
        let params: URLSearchParams;
        try {
          // Decode once: Photos content URIs contain their own escaped path segments.
          params = new URL(url).searchParams;
        } catch {
          return;
        }
        const read = (key: string) => {
          const values = params.getAll(key);
          return values.length === 1 ? values[0] : null;
        };
        const sharedUrl = read("url");
        const sharedText = read("text");

        if (sharedUrl) {
          lastHandled.current = url;
          setLinkInput(sharedUrl);
          router.replace("/link-check");
          return;
        }

        if (sharedText) {
          lastHandled.current = url;
          if (looksLikeUrl(sharedText)) {
            setLinkInput(sharedText);
            router.replace("/link-check");
          } else {
            setMessageInput(sharedText);
            router.replace("/message-check");
          }
          return;
        }

        const imageUri = read("uri") ?? read("imageUri");
        if (imageUri) {
          lastHandled.current = url;
          void setScreenshotAssetFromUri(imageUri);
          router.replace("/screenshot-check");
          return;
        }
        return;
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
  }, [setLinkInput, setMessageInput, setScreenshotAssetFromUri]);
}
