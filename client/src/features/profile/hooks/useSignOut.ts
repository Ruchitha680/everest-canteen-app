import { useCallback, useRef, useState } from 'react';

import { useSession } from '../../auth/context/SessionContext';
import { signOut as revokeSession } from '../../auth/services/authService';
import { markSessionSignedOut } from '../../auth/services/sessionTracker';
import { unregisterPushTokens } from '../../notifications/services/fcmTokenService';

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
    markSessionSignedOut();
    await revokeSession().catch(() => undefined);
    inFlightRef.current = false;
    setIsPending(false);
  }, [clearSession, getIdToken]);

  return { signOut, isPending };
}
