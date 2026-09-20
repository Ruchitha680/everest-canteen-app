import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import { getFirebaseAuth } from '../../../services/firebase/firebase';
import {
  checkSession,
  getSessionStatus,
  sendHeartbeat,
} from './sessionService';

const STORAGE_KEY_PREFIX = 'everest.sessionInvalidated.';
const SESSION_SIGNED_OUT_KEY_PREFIX = 'everest.signedOut.';
const OWN_SESSION_KEY_PREFIX = 'everest.ownSession.';
// How often each tab re-checks its session status with the server. Lowered to
// 10s so other-device sign-outs resolve faster; replaced-session sign-out still
// triggers instantly via the cross-tab `storage` listener, so the poll only
// guards against same-browser cross-tab gaps and other-device logins.
export const POLL_INTERVAL_MS = 10_000;
const HEARTBEAT_INTERVAL_MS = 60_000;
const TAB_RETURN_THROTTLE_MS = 2_000;
// How many consecutive determinations are required before a session may be
// concluded on a genuine signal. A single transient read (momentary 401,
// backgrounding race) must never end a live session on its own.
export const CONSECUTIVE_FAILURES_BEFORE_LOGOUT = 2;

/**
 * Whether a forced ID-token refresh failed because Firebase itself was
 * unreachable rather than because the credential was revoked. A 401 read during
 * such a window is ambiguous (the server could not validate a stale token
 * because no refresh was possible), so it must never count toward ending a
 * session while the network is down.
 */
function isNetworkAuthFailure(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const code = (error as { code?: unknown }).code;
  return (
    typeof code === 'string' &&
    (code === 'auth/network-request-failed' ||
      code === 'auth/internal-error' ||
      code === 'auth/timeout')
  );
}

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

/**
 * Posts the heartbeat to the server so the session document stays fresh. Only
 * federated here so helpers above stay thin.
 */
async function postHeartbeat(uid: string): Promise<void> {
  const sessionId = await getOwnSession(uid).catch(() => null);
  if (!sessionId) {
    return;
  }
  void sendHeartbeat(sessionId);
}

/**
 * Strict session-status reconciliation.
 *
 * The status read is deliberately NOT a general sign-out oracle. A session ends
 * on this device only for two genuinely conclusive reasons:
 *
 *  1. Takeover: the server reports an ACTIVE session owned by a different login
 *     than this device registered (and only after the mismatch holds across
 *     consecutive polls).
 *  2. Dead credentials: the status read is rejected as unauthorized AND the ID
 *     token cannot be force-refreshed (revoked refresh token, e.g. a password
 *     reset) — again only after consecutive confirmations.
 *
 * Everything else — a missing/'none' server document, transient network errors,
 * a momentary 401 that the token refresh clears — must NEVER end the session, on
 * any platform. There is deliberately no pagehide/logout beacon here: closing a
 * tab or backgrounding an app must not delete the session document (that is what
 * made reloads and backgrounding log members out mid-session). Abandoned
 * sessions are reclaimed server-side by the staleness window instead.
 */
export function startSessionStatusPolling(
  uid: string,
  handler: () => void,
): () => void {
  let stopped = false;
  let lastCheckedAt = 0;
  let consecutiveFailures = 0;

  const conclude = (): void => {
    if (stopped) {
      return;
    }
    handler();
  };

  /**
   * Best-effort re-registration when the server reports no session document
   * at all. Never a sign-out trigger: even when registration fails, the member
   * remains signed in to Firebase. It only keeps future takeover detection and
   * push targeting working.
   */
  const reclaimSession = async (): Promise<void> => {
    if (stopped) {
      return;
    }
    const sessionId = `${Date.now()}-${Math.random().toString(36).slice(2, 15)}`;
    const result = await checkSession({ sessionId }).catch(() => null);
    if (result?.ok && result.status === 'registered') {
      storeOwnSession(uid, sessionId);
    }
  };

  const evaluate = async (attempt: number): Promise<void> => {
    if (stopped) {
      return;
    }
    const result = await getSessionStatus();
    if (stopped) {
      return;
    }

    const isInvalidCredentials =
      !result.ok && result.error === 'invalidCredentials';
    const isInvalidated = result.ok && result.status === 'invalidated';

    // Credential remediation. A 401 read or an 'invalidated' status (which in
    // practice only accompanies a password-reset revocation) is conclusive only
    // once a forced token refresh fails. With a refreshed token, retry exactly
    // once before judging the read.
    if ((isInvalidCredentials || isInvalidated) && attempt < 1) {
      let refreshed = false;
      let networkFailure = false;
      try {
        const user = getFirebaseAuth().currentUser;
        if (user) {
          await user.getIdToken(true);
          refreshed = true;
        }
      } catch (error) {
        networkFailure = isNetworkAuthFailure(error);
      }
      if (refreshed) {
        await evaluate(attempt + 1);
        return;
      }
      if (networkFailure) {
        // The forced refresh could not reach Firebase (e.g. offline). The 401
        // read is ambiguous, so it can never end the session during an outage.
        consecutiveFailures = 0;
        return;
      }
      // Token is genuinely un-refreshable: the credential is dead.
      consecutiveFailures += 1;
      if (consecutiveFailures >= CONSECUTIVE_FAILURES_BEFORE_LOGOUT) {
        conclude();
      }
      return;
    }

    if (!result.ok) {
      // Network / unexpected errors, or a read that stayed rejected after the
      // retry: transient by nature — never a single-read sign-out.
      return;
    }

    if (result.status === 'active' && result.sessionId) {
      const ownSessionId = await getOwnSession(uid);
      if (ownSessionId && ownSessionId === result.sessionId) {
        consecutiveFailures = 0;
        return;
      }
      if (ownSessionId && ownSessionId !== result.sessionId) {
        // Another login owns the session — a genuine takeover.
        consecutiveFailures += 1;
        if (consecutiveFailures >= CONSECUTIVE_FAILURES_BEFORE_LOGOUT) {
          conclude();
        }
      }
      return;
    }

    if (result.status === 'none') {
      // A missing session document is NOT a sign-out condition: this device is
      // still authenticated with Firebase. Re-register best-effort so future
      // takeover detection / push targeting keep working; a failing reclaim is
      // deliberately inconsequential.
      const ownSessionId = await getOwnSession(uid);
      if (ownSessionId) {
        void reclaimSession();
      }
    }
    // Anything else ('invalidated' after a successful refresh, unknown status)
    // is not a sign-out signal.
  };

  const checkNow = (): void => {
    if (stopped) {
      return;
    }
    const now = Date.now();
    if (now - lastCheckedAt < TAB_RETURN_THROTTLE_MS) {
      return;
    }
    lastCheckedAt = now;
    void evaluate(0);
  };

  const timer = setInterval(checkNow, POLL_INTERVAL_MS);

  const onVisibilityChange = (): void => {
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible'
    ) {
      checkNow();
    }
  };
  const onFocus = (): void => {
    checkNow();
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
    void postHeartbeat(uid);
  }, HEARTBEAT_INTERVAL_MS);

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

/**
 * Native-only (Android) complement to `startHeartbeatPolling`. Mobile OSes
 * suspend `setInterval` timers while the app is backgrounded, so the periodic
 * heartbeat stops and — after the server's staleness window — the session can
 * be treated as abandoned and evicted by any competing login. Sending a
 * heartbeat the moment the app returns to foreground keeps the server's
 * `lastActiveAt` fresh and prevents a live device from ever looking stale.
 */
export function startAppStateHeartbeat(uid: string): () => void {
  if (Platform.OS === 'web' || typeof AppState === 'undefined') {
    return () => {};
  }

  const onAppStateChange = (next: AppStateStatus): void => {
    if (next !== 'active') {
      return;
    }
    void postHeartbeat(uid);
  };

  const subscription = AppState.addEventListener('change', onAppStateChange);
  return () => subscription.remove();
}
