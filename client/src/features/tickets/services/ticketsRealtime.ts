import { collection, onSnapshot, query } from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { toTicket } from './ticketApi';
import type { Ticket } from '../types';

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
): () => void {
  if (!remoteSyncEnabled()) {
    return () => undefined;
  }

  return subscribeRemoteTickets(onTickets, () => undefined);
}
