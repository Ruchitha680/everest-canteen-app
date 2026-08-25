import { Platform } from 'react-native';
import { collection, onSnapshot, query, where } from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { fetchTickets, toTicket } from './ticketApi';
import type { Ticket } from '../types';

export const TICKETS_POLL_INTERVAL_MS = 5000;

/**
 * Firestore snapshots power live updates on web (menu precedent); Android
 * keeps polling the API until @react-native-firebase lands. Users listen to
 * their own uid-scoped query so foreign tickets never reach their device;
 * chefs follow the whole collection.
 */
export function realtimeTicketsSupported(): boolean {
  return Platform.OS === 'web' && remoteSyncEnabled();
}

function subscribeRemoteTickets(
  options: { isChef: boolean; sessionUid: string | null },
  onTickets: (tickets: Ticket[]) => void,
  onError: () => void,
): () => void {
  const database = getFirebaseFirestore();
  const base = collection(database, 'tickets');
  const scoped =
    !options.isChef && options.sessionUid
      ? query(base, where('uid', '==', options.sessionUid))
      : query(base);
  return onSnapshot(
    scoped,
    (snapshot) => {
      onTickets(
        snapshot.docs
          .map((entry) => toTicket(entry.data()))
          .filter((entry): entry is Ticket => entry !== null),
      );
    },
    onError,
  );
}

/**
 * Single unsubscribe that composes snapshot-or-poll updates for the current
 * viewer. Polling also acts as the fallback when a snapshot errors out, so a
 * rules hiccup degrades to near-real-time instead of dead UI.
 */
export function subscribeToTicketUpdates(
  options: { isChef: boolean; sessionUid: string | null },
  onTickets: (tickets: Ticket[]) => void,
): () => void {
  if (!remoteSyncEnabled()) {
    return () => undefined;
  }

  let pollTimer: ReturnType<typeof setInterval> | null = null;

  const stopPolling = (): void => {
    if (pollTimer !== null) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  const refreshOnce = async (): Promise<void> => {
    try {
      const remote = await fetchTickets(options.isChef);
      if (remote) {
        onTickets(remote);
      }
    } catch {
      // Transient failures keep the last known list on screen.
    }
  };

  const startPolling = (): void => {
    if (pollTimer === null) {
      void refreshOnce();
      pollTimer = setInterval(() => {
        void refreshOnce();
      }, TICKETS_POLL_INTERVAL_MS);
    }
  };

  let unsubscribeSnapshot: (() => void) | null = null;
  if (realtimeTicketsSupported()) {
    unsubscribeSnapshot = subscribeRemoteTickets(
      options,
      onTickets,
      startPolling,
    );
  } else {
    startPolling();
  }

  return () => {
    stopPolling();
    unsubscribeSnapshot?.();
  };
}
