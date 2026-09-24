import AsyncStorage from '@react-native-async-storage/async-storage';

type Listener = (displayName: string | null) => void;

const DISPLAY_NAME_STORAGE_KEY = 'profile.display-name.v1';

const PLACEHOLDER_NAMES = new Set(['User', 'Chef']);

let cachedDisplayName: string | null = null;
const listeners = new Set<Listener>();

function isRealName(name: string): boolean {
  return name.length > 0 && !PLACEHOLDER_NAMES.has(name);
}

void AsyncStorage.getItem(DISPLAY_NAME_STORAGE_KEY)
  .then((raw) => {
    if (raw !== null && isRealName(raw)) {
      cachedDisplayName = raw;
      listeners.forEach((listener) => listener(cachedDisplayName));
    } else if (raw !== null && !PLACEHOLDER_NAMES.has(raw)) {
      void AsyncStorage.removeItem(DISPLAY_NAME_STORAGE_KEY).catch(() => {});
    }
  })
  .catch(() => {
  });

export function peekCachedDisplayName(): string | null {
  return cachedDisplayName;
}

export function setCachedDisplayName(displayName: string | null): void {
  const realName =
    displayName !== null && isRealName(displayName) ? displayName : null;
  cachedDisplayName = realName;
  listeners.forEach((listener) => listener(cachedDisplayName));
  if (realName === null) {
    void AsyncStorage.removeItem(DISPLAY_NAME_STORAGE_KEY).catch(() => {});
  } else {
    void AsyncStorage.setItem(DISPLAY_NAME_STORAGE_KEY, realName).catch(
      () => {},
    );
  }
}

export function subscribeProfileDisplay(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
