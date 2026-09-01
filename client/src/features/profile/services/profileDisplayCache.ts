import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Store for the signed-in account's display name so chrome like the header
 * avatar can react to profile edits instantly without a full refetch
 * round-trip. Kept separate from session/auth state on purpose.
 *
 * The name is also persisted across page refreshes (AsyncStorage) so a cold
 * load never has to fall back to a generic placeholder while the profile
 * fetch is in flight.
 */
type Listener = (displayName: string | null) => void;

const DISPLAY_NAME_STORAGE_KEY = 'profile.display-name.v1';

// Role placeholders (from buildPlaceholderProfile / deriveDisplayName) are
// not real names — they must never be shown or persisted, otherwise a refresh
// would keep greeting the wrong "Hi, User"/"Hi, Chef".
const PLACEHOLDER_NAMES = new Set(['User', 'Chef']);

let cachedDisplayName: string | null = null;
const listeners = new Set<Listener>();

function isRealName(name: string): boolean {
  return name.length > 0 && !PLACEHOLDER_NAMES.has(name);
}

// Hydrate the in-memory value from storage on module load so a page refresh
// paints the last known name synchronously — no "Hi, User" flash. A stale
// placeholder value written by an earlier build is discarded and cleaned up.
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
    // Non-fatal: the header falls back to its loading state.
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
