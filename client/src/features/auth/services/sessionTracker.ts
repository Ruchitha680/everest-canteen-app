import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { getFirebaseAuth } from '../../../services/firebase/firebase';
import {
  getSessionStatus,
  sendHeartbeat,
  sendLogoutBeacon,
} from './sessionService';

const STORAGE_KEY_PREFIX = 'everest.sessionInvalidated.';
const OWN_SESSION_KEY_PREFIX = 'everest.ownSession.';
// Each open web tab registers a token under this prefix. The token count for a
// user decides whether a closing tab is the last one (the only case where the
// shared session may be torn down via the logout beacon).
const TAB_REGISTRY_KEY_PREFIX = 'everest.sessionTab.';
// How often each tab re-checks its session status with the server. Raised from
// 5s to 30s to cut web background HTTP traffic: replaced-session sign-out still
// triggers instantly via the cross-tab `storage` listener, so the poll only
// guards against same-browser cross-tab gaps and other-device logins.
const POLL_INTERVAL_MS = 30_000;
const HEARTBEAT_INTERVAL_MS = 60_000;
// Browsers fire `visibilitychange` and `focus` together when a tab regains
// the foreground, so an immediate check runs from both handlers. Skipping any
// check that already ran within this window collapses the pair into one call
// and prevents overlapping in-flight requests.
const TAB_RETURN_THROTTLE_MS = 2_000;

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

/**
 * Records this browser's own active sessionId so its poll can detect being
 * replaced by another login. The "own" sessionId is shared by every tab of the
 * same browser through localStorage, mirroring the shared Firebase login: the
 * browser is one device with one session. Per-tab sessionStorage would make a
 * freshly opened tab see no session at all. Clears any stale cross-tab
 * invalidation sentinel for a fresh, valid session.
 *
 * Native (Android) apps have no tabs, so their own sessionId is kept in
 * AsyncStorage instead — without it, a replaced phone could never tell that the
 * server now considers a different login active.
 */
export function storeOwnSession(uid: string, sessionId: string): void {
  const storage = safeGetLocalStorage();
  if (storage) {
    try {
      storage.setItem(ownSessionKey(uid), sessionId);
    } catch {
      // localStorage unavailable — ignore.
    }
    try {
      storage.removeItem(storageKey(uid));
    } catch {
      // localStorage unavailable — ignore.
    }
    return;
  }
  void AsyncStorage.setItem(ownSessionKey(uid), sessionId).catch(() => {
    // AsyncStorage unavailable — ignore.
  });
}

/** The sessionId this browser/device last registered for the user, or null. */
export async function getOwnSession(uid: string): Promise<string | null> {
  const storage = safeGetLocalStorage();
  if (storage) {
    try {
      return storage.getItem(ownSessionKey(uid));
    } catch {
      return null;
    }
  }
  try {
    return await AsyncStorage.getItem(ownSessionKey(uid));
  } catch {
    return null;
  }
}

function getOwnSessionSync(uid: string): string | null {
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

/**
 * Clears this browser's recorded sessionId (e.g. after it was replaced). Also
 * scrubs the legacy shared-storage key so an abandoned tab never resurrects
 * with a stale session identity.
 */
export function clearOwnSession(uid: string): void {
  const storage = safeGetLocalStorage();
  if (storage) {
    try {
      storage.removeItem(ownSessionKey(uid));
    } catch {
      // localStorage unavailable — ignore.
    }
    return;
  }
  void AsyncStorage.removeItem(ownSessionKey(uid)).catch(() => {
    // AsyncStorage unavailable — ignore.
  });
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

export function subscribeToPageUnloadLogout(): () => void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return () => {};
  }

  const tabToken = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const ownRegistryKey = `${TAB_REGISTRY_KEY_PREFIX}${tabToken}`;

  const register = (): void => {
    const uid = getFirebaseAuth().currentUser?.uid;
    if (!uid) {
      return;
    }
    try {
      window.localStorage.setItem(ownRegistryKey, uid);
    } catch {
      // localStorage unavailable — ignore.
    }
  };

  const unregister = (): void => {
    try {
      window.localStorage.removeItem(ownRegistryKey);
    } catch {
      // localStorage unavailable — ignore.
    }
  };

  const hasSiblingTab = (): boolean => {
    try {
      const shared = window.localStorage;
      for (let i = 0; i < shared.length; i++) {
        const key = shared.key(i);
        if (
          key &&
          key !== ownRegistryKey &&
          key.startsWith(TAB_REGISTRY_KEY_PREFIX)
        ) {
          return true;
        }
      }
    } catch {
      // localStorage unavailable — assume no sibling.
    }
    return false;
  };

  register();

  const onPageHide = (event: PageTransitionEvent): void => {
    if (event.persisted) {
      return;
    }
    const uid = getFirebaseAuth().currentUser?.uid;
    if (!uid) {
      return;
    }
    const ownSessionId = getOwnSessionSync(uid);
    if (!ownSessionId) {
      return;
    }
    // The session is shared by every tab of this browser, so it may only be
    // released when the LAST signed-in tab closes. Closing one tab while a
    // sibling keeps working must not end the other tab's session.
    unregister();
    if (hasSiblingTab()) {
      return;
    }
    sendLogoutBeacon(ownSessionId);
  };

  window.addEventListener('pagehide', onPageHide);
  return () => {
    unregister();
    window.removeEventListener('pagehide', onPageHide);
  };
}

export function startSessionStatusPolling(
  uid: string,
  handler: () => void,
): () => void {
  let stopped = false;
  let lastCheckedAt = 0;

  const checkNow = async (): Promise<void> => {
    if (stopped) {
      return;
    }
    const now = Date.now();
    if (now - lastCheckedAt < TAB_RETURN_THROTTLE_MS) {
      return;
    }
    lastCheckedAt = now;
    try {
      const result = await getSessionStatus();
      if (stopped) {
        return;
      }
      if (result.ok && result.status === 'invalidated') {
        handler();
        return;
      }
      // The token was revoked (e.g. a password reset) so the status read is
      // rejected server-side before it can report 'invalidated'. Treat a
      // definitive 401 as the same sign-out signal. Transient network errors
      // stay silent and retry on the next interval.
      if (!result.ok && result.error === 'invalidCredentials') {
        handler();
        return;
      }
      // The active session was replaced by a login elsewhere: the server
      // reports 'active' but with a different sessionId than this device
      // registered. Treat that as an invalidation (reliable across separate
      // browser storage partitions, not just same-tab storage events).
      if (result.ok && result.status === 'active' && result.sessionId) {
        const ownSessionId = await getOwnSession(uid);
        if (ownSessionId && ownSessionId !== result.sessionId) {
          handler();
        }
      }
      if (result.ok && result.status === 'none') {
        const ownSessionId = await getOwnSession(uid);
        if (ownSessionId) {
          handler();
        }
      }
    } catch {
      // Network error — will retry on next interval.
    }
  };

  const timer = setInterval(checkNow, POLL_INTERVAL_MS);

  // Browsers throttle timers in BACKGROUND tabs (down to once a minute), so a
  // tab whose session was taken over elsewhere could look "still logged in" for
  // a long time while sitting in another tab/window. Kick the check immediately
  // the moment this tab becomes visible/focused again, so it reconciles as soon
  // as the member actually looks at it.
  const onVisibilityChange = (): void => {
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible'
    ) {
      void checkNow();
    }
  };
  const onFocus = (): void => {
    void checkNow();
  };

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.addEventListener('focus', onFocus);
  }

  return () => {
    stopped = true;
    clearInterval(timer);
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.removeEventListener('focus', onFocus);
    }
  };
}

export function startHeartbeatPolling(uid: string): () => void {
  let stopped = false;

  const timer = setInterval(() => {
    if (stopped) {
      return;
    }
    void (async () => {
      const sessionId = await getOwnSession(uid).catch(() => null);
      if (!sessionId) {
        return;
      }
      void sendHeartbeat(sessionId);
    })();
  }, HEARTBEAT_INTERVAL_MS);

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
