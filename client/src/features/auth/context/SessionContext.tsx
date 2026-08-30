import { onAuthStateChanged } from 'firebase/auth';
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
import { fetchUserRole } from '../services/roleService';
import {
  subscribeToSessionInvalidation,
  startSessionStatusPolling,
  startHeartbeatPolling,
  clearOwnSession,
} from '../services/sessionTracker';
import type { Role, SessionEndReason } from '../types';

interface SessionUser {
  uid: string;
  email: string;
}

interface SessionValue {
  /** Signed-in identity handle from the auth-state listener. */
  user: SessionUser | null;
  /** Role from the stored registration record (server profile endpoint). */
  role: Role | null;
  /** True until the first determination AND any role retrieval settle. */
  isLoading: boolean;
  /** Derived: user !== null && role !== null. */
  isAuthenticated: boolean;
  /** Why the last session ended; drives the Sign-In notice. */
  sessionEndedReason: SessionEndReason;
  /** Retained: current platform uid (existing consumers). */
  uid: string | null;
  /** Retained: simulated-chef fallback path ONLY (no platform event fires there). */
  setRole: (role: Role) => void;
  /** Retained: API client token source. */
  getIdToken: () => Promise<string | null>;
  /** Eager local reset used by sign-out so stale frames can never render. */
  clearSession: () => void;
  /** Resets sessionEndedReason after the Sign-In notice was consumed. */
  dismissSessionEndedNotice: () => void;
  /** Re-runs the role fetch after a restore failure (FR-014 retry). */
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

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ProviderState>(() => ({
    ...IDLE_STATE,
    isLoading: true,
  }));
  const mountedRef = useRef(true);
  const signingOutRef = useRef(false);
  const resolvedOnceRef = useRef(false);
  // True only while the member holds a role-bearing session; losing a mere
  // pre-app verification session (e.g. right after Create Account) is not a
  // revocation and must stay silent.
  const wasAuthenticatedRef = useRef(false);
  const userRef = useRef<SessionUser | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  /**
   * Handles one auth determination. Null events map to an end reason only
   * after the very first resolution (a fresh launch must not show a notice);
   * user events trigger the role fetch before protected content may render.
   */
  const handleAuthEvent = useCallback(
    (user: SessionUser | null, wasResolvedBefore: boolean) => {
      if (!user) {
        const reason: SessionEndReason = !wasResolvedBefore
          ? null
          : signingOutRef.current
            ? 'signedOut'
            : wasAuthenticatedRef.current
              ? 'expired'
              : null;
        signingOutRef.current = false;
        wasAuthenticatedRef.current = false;
        userRef.current = null;
        if (mountedRef.current) {
          setState({ ...IDLE_STATE, reason });
        }
        return;
      }
      userRef.current = user;
      signingOutRef.current = false;
      wasAuthenticatedRef.current = false;
      if (mountedRef.current) {
        setState({ user, role: null, isLoading: true, reason: null });
      }
      void fetchUserRole(user.email).then((result) => {
        // A newer auth event superseded this fetch; drop the stale result.
        if (!mountedRef.current || userRef.current !== user) {
          return;
        }
        wasAuthenticatedRef.current = result.ok;
        setState({
          user,
          role: result.ok ? result.role : null,
          isLoading: false,
          reason: null,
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
    });
    return unsubscribe;
  }, [handleAuthEvent]);

  useEffect(() => {
    const user = state.user;
    if (!user) {
      return;
    }

    const unsubInvalidation = subscribeToSessionInvalidation(user.uid, () => {
      if (mountedRef.current) {
        clearOwnSession(user.uid);
        signingOutRef.current = true;
        wasAuthenticatedRef.current = false;
        userRef.current = null;
        setState({ ...IDLE_STATE, reason: 'invalidated' });
      }
    });

    const unsubPolling = startSessionStatusPolling(user.uid, () => {
      if (mountedRef.current) {
        clearOwnSession(user.uid);
        signingOutRef.current = true;
        wasAuthenticatedRef.current = false;
        userRef.current = null;
        setState({ ...IDLE_STATE, reason: 'invalidated' });
      }
    });

    const unsubHeartbeat = startHeartbeatPolling();

    return () => {
      unsubInvalidation();
      unsubPolling();
      unsubHeartbeat();
    };
  }, [state.user]);

  const setRole = useCallback((next: Role) => {
    setState((prev) => ({ ...prev, role: next }));
  }, []);

  const getIdToken = useCallback(async () => {
    const user = readCurrentUser();
    if (!user?.getIdToken) {
      return null;
    }
    return user.getIdToken();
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
      clearSession,
      dismissSessionEndedNotice,
      retryRestore,
    }),
    [
      state,
      setRole,
      getIdToken,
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
