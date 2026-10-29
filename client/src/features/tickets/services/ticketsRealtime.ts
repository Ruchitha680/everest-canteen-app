import { collection, onSnapshot, query } from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { logger } from '../../../utils/logger';
import {
  REALTIME_INITIAL_TIMEOUT_MS,
  subscribeWithRealtimeRecovery,
} from '../../../services/realtimeRecovery';
import { fetchTickets, toTicket } from './ticketApi';
import type { Ticket, TicketFilters } from '../types';

function subscribeRemoteTickets(
  onTickets: (tickets: Ticket[]) => void,
  onError: () => void,
): () => void {
  const database = getFirebaseFirestore();
  const base = collection(database, 'tickets');
  return onSnapshot(
    query(base),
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

export function subscribeToTicketUpdates(
  onTickets: (tickets: Ticket[]) => void,
  filters?: TicketFilters,
): () => void {
  if (!remoteSyncEnabled()) {
    return () => undefined;
  }

  let active = true;
  let hasNewerData = false;
  let initialFetchPending = true;
  let initialFetchClaimedByRecovery = false;
  const initialFetch = fetchTickets(filters);

  void initialFetch
    .then((tickets) => {
      initialFetchPending = false;
      if (
        active &&
        !hasNewerData &&
        !initialFetchClaimedByRecovery &&
        tickets
      ) {
        hasNewerData = true;
        onTickets(tickets);
      }
    })
    .catch(() => {
      initialFetchPending = false;
    });

  const unsubscribe = subscribeWithRealtimeRecovery<Ticket[]>({
    subscribe: subscribeRemoteTickets,
    refresh: () => {
      if (initialFetchPending) {
        initialFetchClaimedByRecovery = true;
        return initialFetch;
      }
      return fetchTickets(filters);
    },
    onValue: (tickets) => {
      hasNewerData = true;
      onTickets(tickets);
    },
    onError: () =>
      logger.warn(
        'Ticket realtime listener failed; using a slower HTTP refresh until it recovers.',
      ),
    initialTimeoutMs: REALTIME_INITIAL_TIMEOUT_MS,
  });

  return () => {
    active = false;
    unsubscribe();
  };
}
