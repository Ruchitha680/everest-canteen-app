import { useCallback } from 'react';

import { useSession } from '../../auth/context/SessionContext';
import { useOffline } from '../context/OfflineContext';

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
