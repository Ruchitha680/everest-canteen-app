/**
 * Tiny synchronous store for the signed-in account's display name so chrome
 * like the header avatar can react to profile edits instantly without a
 * full refetch round-trip. Kept separate from session/auth state on purpose.
 */
type Listener = (displayName: string | null) => void;

let cachedDisplayName: string | null = null;
const listeners = new Set<Listener>();

export function peekCachedDisplayName(): string | null {
  return cachedDisplayName;
}

export function setCachedDisplayName(displayName: string | null): void {
  cachedDisplayName = displayName;
  listeners.forEach((listener) => listener(cachedDisplayName));
}

export function subscribeProfileDisplay(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
