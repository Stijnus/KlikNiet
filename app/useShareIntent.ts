import { useEffect, useRef } from "react";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { useAppState } from "../src/state/app-state";

function looksLikeUrl(text: string): boolean {
  return /^(https?:\/\/|www\.|[a-z0-9.-]+\.(be|nl|com|org|net|eu|de|fr)([/?#]|$))/i.test(text.trim());
}

export function useShareIntent() {
  const { setLinkInput, setMessageInput, linkFlow, messageFlow } = useAppState();
  const lastHandled = useRef("");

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

      if (url.startsWith("klikniet://share?")) {
        const parsed = Linking.parse(url);
        const params = (parsed.queryParams ?? {}) as Record<string, string>;
        if (params?.url) {
          setLinkInput(params.url);
          router.replace("/link-check");
        } else if (params?.text) {
          setMessageInput(params.text);
          router.replace("/message-check");
        }
        return;
      }

      handleSharedText(url);
    }

    const sub = Linking.addEventListener("url", (event) => {
      handleUrl(event.url);
    });

    Linking.getInitialURL().then((url) => {
      if (url && linkFlow.status === "idle" && messageFlow.status === "idle") {
        handleUrl(url);
      }
    });

    return () => sub.remove();
  }, []);
}
