import { useCallback, useRef, useState } from 'react';

import { useSession } from '../../auth/context/SessionContext';
import { signOut as revokeSession } from '../../auth/services/authService';
import { markSessionSignedOut } from '../../auth/services/sessionTracker';
import { unregisterPushTokens } from '../../notifications/services/fcmTokenService';

/**
 * Signs the member out (spec 010, US5): clears local session state eagerly so
 * guarded screens exit immediately, then revokes the persisted Firebase
 * session. Duplicate taps while a sign-out is in flight are ignored; a failed
 * revoke is still handled (best-effort). Push destinations registered during
 * the session are unregistered first so a logged-out Chef stops receiving
 * notifications on that device (Bug 3).
 *
 * Navigation to /sign-in is handled reactively by AuthGuard when
 * clearSession() flips isAuthenticated to false — no explicit router call
 * is needed and avoiding it prevents the double-render blink.
 */
export function useSignOut(): {
  signOut: () => Promise<void>;
  isPending: boolean;
} {
  const { clearSession, getIdToken } = useSession();
  const [isPending, setIsPending] = useState(false);
  const inFlightRef = useRef(false);

  const signOut = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }
    inFlightRef.current = true;
    setIsPending(true);
    await unregisterPushTokens(getIdToken).catch(() => undefined);
    clearSession();
    // Tell any sibling tab of this same browser that the shared session ended
    // deliberately, so it maps the shared Firebase sign-out to a silent
    // 'signedOut' rather than the 'session expired' notice.
    markSessionSignedOut();
    await revokeSession().catch(() => undefined);
    inFlightRef.current = false;
    setIsPending(false);
  }, [clearSession, getIdToken]);

  return { signOut, isPending };
}
