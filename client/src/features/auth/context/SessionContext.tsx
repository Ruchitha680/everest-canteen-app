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
import { generateSessionId } from '../services/authService';
import {
  subscribeToSessionInvalidation,
  subscribeToSessionSignedOut,
  startSessionStatusPolling,
  startHeartbeatPolling,
  startAppStateHeartbeat,
  clearOwnSession,
  getOwnSession,
  hasInvalidationSignal,
  hasSignedOutSignal,
  markSessionInvalidated,
  storeOwnSession,
} from '../services/sessionTracker';
import { checkSession, getSessionStatus } from '../services/sessionService';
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
  const sessionId = generateSessionId();
  const fcmToken = await getDeviceFCMToken().catch(() => null);
  const result = await checkSession({
    sessionId,
    fcmToken: fcmToken ?? undefined,
  });
  if (result.ok && result.status === 'registered') {
    storeOwnSession(uid, sessionId);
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
  // When the invalidation routine signs out of Firebase itself, the ensuing
  // onAuthStateChanged(null) would otherwise map to 'signedOut'. This
  // one-shot override preserves the true end reason ('invalidated').
  const pendingEndReasonRef = useRef<SessionEndReason>(null);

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
        const lastUid = userRef.current?.uid ?? null;
        const reasonOverride = pendingEndReasonRef.current;
        pendingEndReasonRef.current = null;
        // A sibling tab's deliberate sign-out can end the shared Firebase
        // session before THIS tab's `storage` event is handled. The sentinel is
        // written by the sibling before it signs out, so reading it again at the
        // auth-null moment keeps the end reason 'signedOut' (silent) regardless
        // of event ordering instead of mis-labelling it 'expired'. A takeover is
        // identical from the auth-null's point of view: the takeover tab writes
        // the invalidation sentinel first, so that signal must map to the
        // 'invalidated' device overlay the same way.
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
      signingOutRef.current = false;
      wasAuthenticatedRef.current = false;
      if (mountedRef.current) {
        setState((prev) => {
          // A fresh determination must never wipe a role that a successful
          // sign-in already published: LoginScreen calls setRole right after
          // the signIn promise resolves, and the Firebase auth-state event for
          // that same user can land AFTER that publish (it is queued behind the
          // token refresh / session-check latency). Resetting role to null
          // unconditionally and then failing the role re-fetch left the member
          // stranded on the sign-in screen with isAuthenticated=false and no
          // error, while the persisted Firebase session logged them straight in
          // on the next page load. Preserve the role while the sign-in settles,
          // for the same member or an in-flight login whose event has not fired.
          const sameMember = prev.user === null || prev.user.uid === user.uid;
          const preservedRole = sameMember ? prev.role : null;
          return {
            user,
            role: preservedRole,
            // Once a role is known no page needs to wait on the re-fetch; only
            // the first resolution (no role yet) keeps the loading gate on.
            isLoading: preservedRole !== null ? prev.isLoading : true,
            reason: null,
          };
        });
      }
      void fetchUserRole(user.email).then((result) => {
        // A newer auth event superseded this fetch; drop the stale result.
        if (!mountedRef.current || userRef.current !== user) {
          return;
        }
        wasAuthenticatedRef.current = result.ok;
        setState((prev) => {
          // If an active sign-in already published the role via setRole (from
          // the same successful signIn response), don't let a failed role
          // re-fetch erase it. That race kept the session unauthenticated even
          // though Firebase had authenticated, stranding the member on the
          // sign-in screen with no error. On a fresh restore (no setRole yet,
          // prev.role is null) the original fail-safe behavior is preserved.
          if (prev.role && !result.ok) {
            return { ...prev, isLoading: false };
          }
          // A transport failure during a fresh restore means the member is still
          // signed in to Firebase but the outage hid the role. Keep the session
          // "restoring" instead of degrading to an unauthenticated redirect —
          // the offline gate's Try Again finishes the restore once the network
          // is back, so the member is never bounced to Sign-In by an outage. An
          // HTTP-level 'none' still degrades to the FR-014 restore path.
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
    });
    return unsubscribe;
  }, [handleAuthEvent]);

  useEffect(() => {
    const user = state.user;
    if (!user) {
      return;
    }

    /**
     * Ends the session for BOTH signals that a login elsewhere replaced it
     * (status poll disagreement OR a sibling tab's invalidation sentinel).
     * Signing out of Firebase is what actually ends this tab's persisted
     * session — without it, a fresh tab would silently restore the account
     * even though the server no longer recognizes this session.
     */
    const endSession = () => {
      if (!mountedRef.current) {
        return;
      }
      void (async () => {
        // Re-verify ownership BEFORE signing out. When Tab-A takes over, Tab-B
        // (the kicked tab) re-broadcasts the invalidation sentinel as it signs
        // out — and Tab-A would receive that same broadcast and kill itself.
        // Only sign out once the server confirms this tab's own sessionId is no
        // longer the active one; a still-matching session means the takeover
        // belongs to THIS tab and the broadcast was a stale echo.
        if (mountedRef.current) {
          const status = await getSessionStatus().catch(() => null);
          if (status?.ok && status.status === 'active' && status.sessionId) {
            const ownSessionId = await getOwnSession(user.uid).catch(
              () => null,
            );
            if (ownSessionId && ownSessionId === status.sessionId) {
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
        clearOwnSession(user.uid);
        // Remove this device's FCM token from the server so it no longer
        // receives push notifications. Must run while the ID token is still
        // valid (before firebaseSignOut).
        await unregisterPushTokens(getIdToken).catch(() => undefined);
        // Alert any sibling tabs of this same browser that the shared account's
        // session ended, so they do not wait for their own next poll.
        markSessionInvalidated();
        void firebaseSignOut(getFirebaseAuth()).catch(() => {
          // Already signed out, offline, or the token was revoked mid-flight —
          // the eager reset above already ended the session UI.
        });
      })();
    };

    // A sibling tab of this browser deliberately signed the shared session out.
    // The eager reset mirrors clearSession() so the AuthGuard redirects this tab
    // to /sign-in silently; the pending-end override keeps the shared
    // onAuthStateChanged(null) (fired by the sibling's firebaseSignOut) mapped
    // to 'signedOut' instead of a bogus 'expired' notice.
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
      state.user,
      state.role,
      state.isLoading,
      state.reason,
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
