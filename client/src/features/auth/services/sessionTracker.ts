import { Platform } from 'react-native';

import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { getSessionStatus, sendHeartbeat } from './sessionService';

const STORAGE_KEY_PREFIX = 'everest.sessionInvalidated.';
const POLL_INTERVAL_MS = 10_000;
const HEARTBEAT_INTERVAL_MS = 60_000;

function storageKey(uid: string): string {
  return `${STORAGE_KEY_PREFIX}${uid}`;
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
        if (!stopped && result.ok && result.status === 'invalidated') {
          handler();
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
