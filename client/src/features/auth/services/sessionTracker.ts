import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { logger } from '../../../utils/logger';
import {
  checkSession,
  getSessionStatus,
  sendHeartbeat,
} from './sessionService';

const STORAGE_KEY_PREFIX = 'everest.sessionInvalidated.';
const SESSION_SIGNED_OUT_KEY_PREFIX = 'everest.signedOut.';
const OWN_SESSION_KEY_PREFIX = 'everest.ownSession.';
export const POLL_INTERVAL_MS = 10_000;
const HEARTBEAT_INTERVAL_MS = 60_000;
const TAB_RETURN_THROTTLE_MS = 2_000;
export const CONSECUTIVE_FAILURES_BEFORE_LOGOUT = 2;
const CONSECUTIVE_FAILURE_WINDOW_MS = 60_000;

function isNetworkAuthFailure(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const code = (error as { code?: unknown }).code;
  return (
    typeof code === 'string' &&
    (code === 'auth/network-request-failed' ||
      code === 'auth/internal-error' ||
      code === 'auth/timeout' ||
      code === 'auth/too-many-requests')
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

export function storeOwnSession(uid: string, sessionId: string): void {
  const storage = safeGetLocalStorage();
  if (storage) {
    try {
      storage.setItem(ownSessionKey(uid), sessionId);
    } catch (error) {
      logger.warn(
        `Session marker write failed for "${ownSessionKey(uid)}"`,
        error,
      );
    }
    try {
      storage.removeItem(storageKey(uid));
    } catch (error) {
      logger.warn(
        `Session invalidation marker clear failed for "${storageKey(uid)}"`,
        error,
      );
    }
    try {
      storage.removeItem(sessionSignedOutKey(uid));
    } catch (error) {
      logger.warn(
        `Session signed-out marker clear failed for "${sessionSignedOutKey(uid)}"`,
        error,
      );
    }
    return;
  }
  void AsyncStorage.setItem(ownSessionKey(uid), sessionId).catch(
    () => undefined,
  );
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
    } catch (error) {
      logger.warn(
        `Session marker clear failed for "${ownSessionKey(uid)}"`,
        error,
      );
    }
    return;
  }
  void AsyncStorage.removeItem(ownSessionKey(uid)).catch(() => {});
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
  } catch (error) {
    logger.warn(
      `Session invalidation marker write failed for "${storageKey(uid)}"`,
      error,
    );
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
  } catch (error) {
    logger.warn(
      `Session signed-out marker write failed for "${sessionSignedOutKey(uid)}"`,
      error,
    );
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

async function postHeartbeat(uid: string): Promise<void> {
  const sessionId = await getOwnSession(uid).catch(() => null);
  if (!sessionId) {
    return;
  }
  void sendHeartbeat(sessionId);
}

let reclaimInFlight: Promise<void> | null = null;

interface ReclaimSessionOptions {
  fcmToken?: string;
}

export async function reclaimSession(
  uid: string,
  options: ReclaimSessionOptions = {},
): Promise<void> {
  if (reclaimInFlight) {
    await reclaimInFlight;
    return;
  }
  const sessionId = `${Date.now()}-${Math.random().toString(36).slice(2, 15)}`;
  const run = (async () => {
    const result = await checkSession({
      sessionId,
      fcmToken: options.fcmToken,
    }).catch(() => null);
    if (result?.ok && result.status === 'registered') {
      storeOwnSession(uid, sessionId);
    }
  })().finally(() => {
    reclaimInFlight = null;
  });
  reclaimInFlight = run;
  await run;
}

export function startSessionStatusPolling(
  uid: string,
  handler: () => void,
): () => void {
  let stopped = false;
  let lastCheckedAt = 0;
  let consecutiveFailures = 0;
  let lastFailureAt = 0;

  const conclude = (): void => {
    if (stopped) {
      return;
    }
    handler();
  };

  const resetFailures = (): void => {
    consecutiveFailures = 0;
    lastFailureAt = 0;
  };

  const recordFailure = (): void => {
    const now = Date.now();
    if (now - lastFailureAt >= CONSECUTIVE_FAILURE_WINDOW_MS) {
      consecutiveFailures = 1;
    } else {
      consecutiveFailures += 1;
    }
    lastFailureAt = now;
    if (consecutiveFailures >= CONSECUTIVE_FAILURES_BEFORE_LOGOUT) {
      conclude();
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
        resetFailures();
        return;
      }
      recordFailure();
      return;
    }

    if (!result.ok) {
      return;
    }

    if (result.status === 'active' && result.sessionId) {
      const ownSessionId = await getOwnSession(uid);
      if (ownSessionId && ownSessionId === result.sessionId) {
        resetFailures();
        return;
      }
      if (ownSessionId && ownSessionId !== result.sessionId) {
        recordFailure();
      }
      return;
    }

    if (result.status === 'none') {
      const ownSessionId = await getOwnSession(uid);
      if (ownSessionId) {
        void reclaimSession(uid);
      }
      return;
    }

    if (result.status === 'invalidated') {
      recordFailure();
    }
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
