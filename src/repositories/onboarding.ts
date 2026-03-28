import AsyncStorage from "@react-native-async-storage/async-storage";

const ONBOARDING_KEY = "@klikniet/onboarding-complete";
const listeners = new Set<(seen: boolean) => void>();

let cachedSeenState: boolean | null = null;

function publish(seen: boolean) {
  cachedSeenState = seen;

  for (const listener of listeners) {
    listener(seen);
  }
}

export function subscribeToOnboarding(
  listener: (seen: boolean) => void
): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export async function hasSeenOnboarding(): Promise<boolean> {
  if (cachedSeenState !== null) {
    return cachedSeenState;
  }

  try {
    const value = await AsyncStorage.getItem(ONBOARDING_KEY);
    const seen = value === "true";
    cachedSeenState = seen;
    return seen;
  } catch {
    cachedSeenState = false;
    return false;
  }
}

export async function markOnboardingSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDING_KEY, "true");
  } catch {
    // Non-fatal — user will see onboarding again next launch
  }

  publish(true);
}
