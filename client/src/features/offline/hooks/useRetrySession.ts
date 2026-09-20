import { useCallback } from 'react';

import { useSession } from '../../auth/context/SessionContext';
import { useOffline } from '../context/OfflineContext';

/**
 * Try Again handler for the offline screen. Unblocks the app only when the
 * reachability probe genuinely succeeds (`retry`). When the app is in the
 * degraded "Firebase user present but role not yet fetched" state — a boot or
 * session restore that ran while the network was down kept the member either
 * loading or on Sign-In — the same tap finishes that interrupted restore so
 * the member lands back on their screen (Menu, via the Splash/Sign-In
 * authenticated redirect) instead of being stranded by an outage.
 */
export function useRetrySession() {
  const { isChecking, retry } = useOffline();
  const session = useSession();

  const retryAndRestore = useCallback(async (): Promise<boolean> => {
    const online = await retry();
    if (online && session.user !== null && session.role === null) {
      session.retryRestore();
    }
    return online;
  }, [retry, session]);

  return { isChecking, retry: retryAndRestore };
}
