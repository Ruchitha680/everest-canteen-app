import { onAuthStateChanged, signOut as firebaseSignOut } from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { unregisterPushTokens } from '../../notifications/services/fcmTokenService';
import { getDeviceFCMToken } from '../../notifications/hooks/useFCMToken';
import { fetchUserRole } from '../services/roleService';
import {
  clearOwnSession,
  getOwnSession,
  hasInvalidationSignal,
  hasSignedOutSignal,
  markSessionInvalidated,
  reclaimSession,
  startAppStateHeartbeat,
  startHeartbeatPolling,
  startSessionStatusPolling,
  subscribeToSessionInvalidation,
  subscribeToSessionSignedOut,
} from '../services/sessionTracker';
import { getSessionStatus, logoutSession } from '../services/sessionService';
import type { Role, SessionEndReason } from '../types';

interface SessionUser {
  uid: string;
  email: string;
}

interface SessionValue {
  user: SessionUser | null;
  role: Role | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  sessionEndedReason: SessionEndReason;
  uid: string | null;
  setRole: (role: Role) => void;
  getIdToken: () => Promise<string | null>;
  idToken: string | null;
  clearSession: () => void;
  dismissSessionEndedNotice: () => void;
  retryRestore: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

interface ProviderState {
  user: SessionUser | null;
  role: Role | null;
  isLoading: boolean;
  reason: SessionEndReason;
}

const IDLE_STATE: ProviderState = {
  user: null,
  role: null,
  isLoading: false,
  reason: null,
};

function readCurrentUser(): {
  uid?: string;
  getIdToken?: () => Promise<string>;
} | null {
  try {
    return getFirebaseAuth().currentUser ?? null;
  } catch {
    return null;
  }
}

async function reclaimSessionOnRestore(uid: string): Promise<void> {
  const ownSessionId = await getOwnSession(uid).catch(() => null);
  if (!ownSessionId) {
    return;
  }
  const status = await getSessionStatus().catch(() => null);
  if (!status?.ok) {
    return;
  }
  if (status.status !== 'none') {
    return;
  }
  const fcmToken = await getDeviceFCMToken().catch(() => null);
  await reclaimSession(uid, { fcmToken: fcmToken ?? undefined });
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ProviderState>(() => ({
    ...IDLE_STATE,
    isLoading: true,
  }));
  const mountedRef = useRef(true);
  const signingOutRef = useRef(false);
  const resolvedOnceRef = useRef(false);
  const wasAuthenticatedRef = useRef(false);
  const userRef = useRef<SessionUser | null>(null);
  const pendingEndReasonRef = useRef<SessionEndReason>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleAuthEvent = useCallback(
    (user: SessionUser | null, wasResolvedBefore: boolean) => {
      if (!user) {
        const lastUid = userRef.current?.uid ?? null;
        const reasonOverride = pendingEndReasonRef.current;
        pendingEndReasonRef.current = null;
        const reason: SessionEndReason = !wasResolvedBefore
          ? null
          : (reasonOverride ??
            (lastUid !== null && hasSignedOutSignal(lastUid)
              ? 'signedOut'
              : lastUid !== null && hasInvalidationSignal(lastUid)
                ? 'invalidated'
                : signingOutRef.current
                  ? 'signedOut'
                  : wasAuthenticatedRef.current
                    ? 'expired'
                    : null));
        signingOutRef.current = false;
        wasAuthenticatedRef.current = false;
        userRef.current = null;
        if (mountedRef.current) {
          setState({ ...IDLE_STATE, reason });
        }
        return;
      }
      userRef.current = user;
      (user as { getIdToken?: () => Promise<string> } | null)
        ?.getIdToken?.()
        .then((t: string) => {
          if (mountedRef.current && userRef.current === user) {
            setIdToken(t);
          }
        });
      signingOutRef.current = false;
      wasAuthenticatedRef.current = false;
      if (mountedRef.current) {
        setState((prev) => {
          const sameMember = prev.user === null || prev.user.uid === user.uid;
          const preservedRole = sameMember ? prev.role : null;
          return {
            user,
            role: preservedRole,
            isLoading: preservedRole !== null ? prev.isLoading : true,
            reason: null,
          };
        });
      }
      void fetchUserRole(user.email).then((result) => {
        if (!mountedRef.current || userRef.current !== user) {
          return;
        }
        wasAuthenticatedRef.current = result.ok;
        setState((prev) => {
          if (prev.role && !result.ok) {
            return { ...prev, isLoading: false };
          }
          if (!result.ok && result.reason === 'network' && !prev.role) {
            return { user, role: null, isLoading: true, reason: null };
          }
          return {
            user,
            role: result.ok ? result.role : null,
            isLoading: false,
            reason: null,
          };
        });
      });
    },
    [],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(getFirebaseAuth(), (user) => {
      const wasResolvedBefore = resolvedOnceRef.current;
      resolvedOnceRef.current = true;
      handleAuthEvent(
        user ? { uid: user.uid, email: user.email ?? '' } : null,
        wasResolvedBefore,
      );
      void (user as { getIdToken?: () => Promise<string>; uid?: string } | null)
        ?.getIdToken?.()
        .then((t: string) => {
          if (mountedRef.current && userRef.current?.uid === user?.uid) {
            setIdToken(t);
          }
        });
    });
    return unsubscribe;
  }, [handleAuthEvent]);

  useEffect(() => {
    const user = state.user;
    if (!user) {
      return;
    }

    const endSession = () => {
      if (!mountedRef.current) {
        return;
      }
      void (async () => {
        if (mountedRef.current) {
          const status = await getSessionStatus().catch(() => null);
          if (status) {
            if (status.ok) {
              if (status.status === 'active' && status.sessionId) {
                const ownSessionId = await getOwnSession(user.uid).catch(
                  () => null,
                );
                if (ownSessionId && ownSessionId === status.sessionId) {
                  return;
                }
              }
            } else if (status.error !== 'invalidCredentials') {
              return;
            }
          }
        }
        if (!mountedRef.current) {
          return;
        }
        pendingEndReasonRef.current = 'invalidated';
        signingOutRef.current = true;
        wasAuthenticatedRef.current = false;
        userRef.current = null;
        setState({ ...IDLE_STATE, reason: 'invalidated' });
        const ownSessionId = await getOwnSession(user.uid).catch(() => null);
        clearOwnSession(user.uid);
        await logoutSession(ownSessionId ?? undefined).catch(() => undefined);
        await unregisterPushTokens(getIdToken).catch(() => undefined);
        markSessionInvalidated();
        void firebaseSignOut(getFirebaseAuth()).catch(() => {});
      })();
    };

    const handleSignedOutElsewhere = () => {
      if (!mountedRef.current) {
        return;
      }
      pendingEndReasonRef.current = 'signedOut';
      signingOutRef.current = true;
      wasAuthenticatedRef.current = false;
      userRef.current = null;
      clearOwnSession(user.uid);
      setState({ ...IDLE_STATE, reason: 'signedOut' });
    };

    const unsubInvalidation = subscribeToSessionInvalidation(
      user.uid,
      endSession,
    );

    const unsubSignedOut = subscribeToSessionSignedOut(
      user.uid,
      handleSignedOutElsewhere,
    );

    const unsubPolling = startSessionStatusPolling(user.uid, endSession);

    const unsubHeartbeat = startHeartbeatPolling(user.uid);

    const unsubAppStateHeartbeat = startAppStateHeartbeat(user.uid);

    void reclaimSessionOnRestore(user.uid);

    return () => {
      unsubInvalidation();
      unsubSignedOut();
      unsubPolling();
      unsubHeartbeat();
      unsubAppStateHeartbeat();
    };
  }, [state.user]);

  const setRole = useCallback((next: Role) => {
    setState((prev) => ({ ...prev, role: next }));
  }, []);

  const [idToken, setIdToken] = useState<string | null>(null);

  const getIdToken = useCallback(async () => {
    const user = readCurrentUser();
    if (!user?.getIdToken) {
      setIdToken(null);
      return null;
    }
    const token = await user.getIdToken();
    setIdToken(token);
    return token;
  }, []);

  const clearSession = useCallback(() => {
    signingOutRef.current = true;
    userRef.current = null;
    setState({ ...IDLE_STATE, reason: 'signedOut' });
  }, []);

  const dismissSessionEndedNotice = useCallback(() => {
    setState((prev) => ({ ...prev, reason: null }));
  }, []);

  const retryRestore = useCallback(() => {
    const user = userRef.current;
    if (!user) {
      return;
    }
    handleAuthEvent(user, true);
  }, [handleAuthEvent]);

  const value = useMemo<SessionValue>(
    () => ({
      user: state.user,
      role: state.role,
      isLoading: state.isLoading,
      isAuthenticated: state.user !== null && state.role !== null,
      sessionEndedReason: state.reason,
      get uid() {
        return readCurrentUser()?.uid ?? null;
      },
      setRole,
      getIdToken,
      idToken,
      clearSession,
      dismissSessionEndedNotice,
      retryRestore,
    }),
    [
      state.user,
      state.role,
      state.isLoading,
      state.reason,
      setRole,
      getIdToken,
      idToken,
      clearSession,
      dismissSessionEndedNotice,
      retryRestore,
    ],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error('useSession must be used inside a SessionProvider');
  }
  return value;
}
