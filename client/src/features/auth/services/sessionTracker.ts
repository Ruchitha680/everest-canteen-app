import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { getFirebaseAuth } from '../../../services/firebase/firebase';
import {
  getSessionStatus,
  sendHeartbeat,
  sendLogoutBeacon,
} from './sessionService';

const STORAGE_KEY_PREFIX = 'everest.sessionInvalidated.';
const SESSION_SIGNED_OUT_KEY_PREFIX = 'everest.signedOut.';
const OWN_SESSION_KEY_PREFIX = 'everest.ownSession.';
const TAB_REGISTRY_KEY_PREFIX = 'everest.sessionTab.';
const SAME_TAB_RELOAD_KEY = 'everest.sameTabReload.';
// How often each tab re-checks its session status with the server. Lowered to
// 10s so other-device sign-outs resolve faster; replaced-session sign-out still
// triggers instantly via the cross-tab `storage` listener, so the poll only
// guards against same-browser cross-tab gaps and other-device logins.
export const POLL_INTERVAL_MS = 10_000;
const HEARTBEAT_INTERVAL_MS = 60_000;
const TAB_RETURN_THROTTLE_MS = 2_000;
const RECLAIM_GRACE_MS = 5_000;

function storageKey(uid: string): string {
  return `${STORAGE_KEY_PREFIX}${uid}`;
}

function sessionSignedOutKey(uid: string): string {
  return `${SESSION_SIGNED_OUT_KEY_PREFIX}${uid}`;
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

function safeGetSessionStorage(): Storage | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  try {
    return window.sessionStorage;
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
 * invalidation or deliberate-sign-out sentinel for a fresh, valid session.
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
      // ignore
    }
    try {
      storage.removeItem(storageKey(uid));
    } catch {
      // ignore
    }
    try {
      storage.removeItem(sessionSignedOutKey(uid));
    } catch {
      // localStorage unavailable — ignore.
    }
    return;
  }
  void AsyncStorage.setItem(ownSessionKey(uid), sessionId).catch(() => {
    // ignore
  });
}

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

export function clearOwnSession(uid: string): void {
  const storage = safeGetLocalStorage();
  if (storage) {
    try {
      storage.removeItem(ownSessionKey(uid));
    } catch {
      // ignore
    }
    return;
  }
  void AsyncStorage.removeItem(ownSessionKey(uid)).catch(() => {
    // ignore
  });
}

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
    // ignore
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

export function markSameTabReload(): void {
  const storage = safeGetSessionStorage();
  if (!storage) {
    return;
  }
  try {
    storage.setItem(SAME_TAB_RELOAD_KEY, Date.now().toString());
  } catch {
    // ignore
  }
}

export function consumeSameTabReloadMarker(): boolean {
  const storage = safeGetSessionStorage();
  if (!storage) {
    return false;
  }
  try {
    const marker = storage.getItem(SAME_TAB_RELOAD_KEY);
    storage.removeItem(SAME_TAB_RELOAD_KEY);
    return marker !== null;
  } catch {
    return false;
  }
}

/**
 * Writes the cross-tab "deliberate sign-out" sentinel keyed by the signed-in
 * user's uid. Member-initiated sign-outs write this before Firebase signs the
 * shared browser session out so sibling tabs map the ensuing auth-null event to
 * a silent 'signedOut' instead of a bogus 'expired' notice. Deliberately
 * separate from the invalidation sentinel: takeover sign-outs must still
 * display the "logged in from another device" overlay.
 */
export function markSessionSignedOut(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return;
  }
  const uid = getFirebaseAuth().currentUser?.uid;
  if (!uid) {
    return;
  }
  try {
    localStorage.setItem(sessionSignedOutKey(uid), Date.now().toString());
  } catch {
    // localStorage unavailable — ignore.
  }
}

export function subscribeToSessionSignedOut(
  uid: string,
  handler: () => void,
): () => void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return () => {};
  }

  const listener = (event: StorageEvent) => {
    if (event.key === sessionSignedOutKey(uid) || event.key === null) {
      handler();
    }
  };

  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}

/**
 * Whether a sibling tab of the same browser has written the deliberate
 * sign-out sentinel for `uid`. The shared session's `onAuthStateChanged(null)`
 * can land in a sibling BEFORE its `storage` event is dispatched, which would
 * otherwise look like an unexplained server-side expiry. Reading the sentinel
 * synchronously at the auth-null moment maps such sign-outs to a silent
 * 'signedOut' regardless of event ordering. The sentinel is cleared on the next
 * successful login (see `storeOwnSession`).
 */
export function hasSignedOutSignal(uid: string): boolean {
  const storage = safeGetLocalStorage();
  if (!storage) {
    return false;
  }
  try {
    return storage.getItem(sessionSignedOutKey(uid)) !== null;
  } catch {
    return false;
  }
}

/**
 * Whether a sibling tab of this browser has written the cross-tab invalidation
 * sentinel (see `markSessionInvalidated`, which stores under
 * `everest.sessionInvalidated.{uid}`). A takeover by another device ends the
 * shared browser session in the SAME way a deliberate sign-out does: the
 * takeover tab writes its sentinel and then signs out of Firebase, and the
 * sibling's auth-null can land before its own `storage` event is processed.
 * Reading this synchronously at the auth-null moment keeps takeovers mapped to
 * the 'invalidated' device overlay instead of a bogus 'expired' notice. Cleared
 * on the next successful login (see `storeOwnSession`).
 */
export function hasInvalidationSignal(uid: string): boolean {
  const storage = safeGetLocalStorage();
  if (!storage) {
    return false;
  }
  try {
    return storage.getItem(storageKey(uid)) !== null;
  } catch {
    return false;
  }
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
      // ignore
    }
  };

  const unregister = (): void => {
    try {
      window.localStorage.removeItem(ownRegistryKey);
    } catch {
      // ignore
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
      // ignore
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
    unregister();
    if (hasSiblingTab()) {
      return;
    }
    markSameTabReload();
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

  const bootGraceUntil = consumeSameTabReloadMarker()
    ? Date.now() + RECLAIM_GRACE_MS
    : 0;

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
      if (!result.ok && result.error === 'invalidCredentials') {
        handler();
        return;
      }
      if (result.ok && result.status === 'active' && result.sessionId) {
        const ownSessionId = await getOwnSession(uid);
        if (ownSessionId && ownSessionId !== result.sessionId) {
          handler();
        }
      }
      if (result.ok && result.status === 'none') {
        if (Date.now() < bootGraceUntil) {
          return;
        }
        const ownSessionId = await getOwnSession(uid);
        if (ownSessionId) {
          handler();
        }
      }
    } catch {
      // ignore
    }
  };

  const timer = setInterval(checkNow, POLL_INTERVAL_MS);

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
