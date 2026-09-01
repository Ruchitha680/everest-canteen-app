import { useCallback, useRef, useState } from 'react';
import { useRouter } from 'expo-router';

import { useSession } from '../../auth/context/SessionContext';
import { signOut as revokeSession } from '../../auth/services/authService';
import { unregisterPushTokens } from '../../notifications/services/fcmTokenService';

/**
 * Signs the member out (spec 010, US5): clears local session state eagerly so
 * guarded screens exit immediately, then revokes the persisted Firebase
 * session and routes to sign-in once settled. Duplicate taps while a sign-out
 * is in flight are ignored; a failed revoke still routes (best-effort). Push
 * destinations registered during the session are unregistered first so a
 * logged-out Chef stops receiving notifications on that device (Bug 3).
 */
export function useSignOut(): {
  signOut: () => Promise<void>;
  isPending: boolean;
} {
  const router = useRouter();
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
    await revokeSession().catch(() => undefined);
    inFlightRef.current = false;
    setIsPending(false);
    router.replace('/sign-in');
  }, [clearSession, getIdToken, router]);

  return { signOut, isPending };
}
