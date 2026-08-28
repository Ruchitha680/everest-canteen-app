import { Platform } from 'react-native';

import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { getSessionStatus, sendHeartbeat } from './sessionService';

const STORAGE_KEY_PREFIX = 'everest.sessionInvalidated.';
const OWN_SESSION_KEY_PREFIX = 'everest.ownSession.';
const POLL_INTERVAL_MS = 10_000;
const HEARTBEAT_INTERVAL_MS = 60_000;

function storageKey(uid: string): string {
  return `${STORAGE_KEY_PREFIX}${uid}`;
}

function ownSessionKey(uid: string): string {
  return `${OWN_SESSION_KEY_PREFIX}${uid}`;
}

function safeGetLocalStorage(): Storage | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Records this device's own active sessionId so its poll can detect being
 *  replaced by another login. Clears any stale cross-tab invalidation sentinel
 *  for a fresh, valid session. */
export function storeOwnSession(uid: string, sessionId: string): void {
  const storage = safeGetLocalStorage();
  if (!storage) {
    return;
  }
  try {
    storage.setItem(ownSessionKey(uid), sessionId);
    storage.removeItem(storageKey(uid));
  } catch {
    // localStorage unavailable — ignore.
  }
}

/** The sessionId this device last registered for the user, or null. */
export function getOwnSession(uid: string): string | null {
  const storage = safeGetLocalStorage();
  if (!storage) {
    return null;
  }
  try {
    return storage.getItem(ownSessionKey(uid));
  } catch {
    return null;
  }
}

/** Clears this device's recorded sessionId (e.g. after it was replaced). */
export function clearOwnSession(uid: string): void {
  const storage = safeGetLocalStorage();
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(ownSessionKey(uid));
  } catch {
    // localStorage unavailable — ignore.
  }
}

/**
 * Writes the cross-tab invalidation sentinel keyed by the signed-in user's
 * uid (the same uid `subscribeToSessionInvalidation` listens on). The session
 * document lives at `sessions/{uid}`, so the key must be the uid — not the
 * opaque generated `sessionId` value — or the other tab's storage event never
 * matches.
 */
export function markSessionInvalidated(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return;
  }
  const uid = getFirebaseAuth().currentUser?.uid;
  if (!uid) {
    return;
  }
  try {
    localStorage.setItem(storageKey(uid), Date.now().toString());
  } catch {
    // localStorage unavailable — ignore.
  }
}

export function subscribeToSessionInvalidation(
  uid: string,
  handler: () => void,
): () => void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return () => {};
  }

  const listener = (event: StorageEvent) => {
    if (event.key === storageKey(uid) || event.key === null) {
      handler();
    }
  };

  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}

export function startSessionStatusPolling(
  uid: string,
  handler: () => void,
): () => void {
  let stopped = false;

  const timer = setInterval(() => {
    if (stopped) {
      return;
    }
    void (async () => {
      try {
        const result = await getSessionStatus();
        if (stopped) {
          return;
        }
        if (result.ok && result.status === 'invalidated') {
          handler();
          return;
        }
        // The active session was replaced by a login elsewhere: the server
        // reports 'active' but with a different sessionId than this device
        // registered. Treat that as an invalidation (reliable across separate
        // browser storage partitions, not just same-tab storage events).
        if (result.ok && result.status === 'active' && result.sessionId) {
          const ownSessionId = getOwnSession(uid);
          if (ownSessionId && ownSessionId !== result.sessionId) {
            handler();
          }
        }
      } catch {
        // Network error — will retry on next interval.
      }
    })();
  }, POLL_INTERVAL_MS);

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

export function startHeartbeatPolling(): () => void {
  let stopped = false;

  const timer = setInterval(() => {
    if (stopped) {
      return;
    }
    void sendHeartbeat();
  }, HEARTBEAT_INTERVAL_MS);

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
