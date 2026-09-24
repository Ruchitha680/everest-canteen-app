import { Platform } from 'react-native';
import { collection, onSnapshot, query } from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { currentTokenOrNull, fetchTickets, toTicket } from './ticketApi';
import { subscribeToSseStream } from '../../../services/api/sseClient';
import type { Ticket } from '../types';

export const TICKETS_POLL_INTERVAL_MS = 5000;

export function realtimeTicketsSupported(): boolean {
  return Platform.OS === 'web' && remoteSyncEnabled();
}

export function realtimeTicketsSSESupported(): boolean {
  return Platform.OS !== 'web' && remoteSyncEnabled();
}

function subscribeRemoteTickets(
  _options: { isChef: boolean; sessionUid: string | null },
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

  let unsubscribeLive: (() => void) | null = null;
  if (realtimeTicketsSupported()) {
    unsubscribeLive = subscribeRemoteTickets(
      options,
      onTickets,
      () => undefined,
    );
  } else if (realtimeTicketsSSESupported()) {
    let fellBack = false;
    const startFallbackPolling = (): void => {
      if (!fellBack) {
        fellBack = true;
        startPolling();
      }
    };
    try {
      unsubscribeLive = subscribeRemoteTicketsSSE(
        onTickets,
        startFallbackPolling,
      );
    } catch {
      startFallbackPolling();
    }
  } else {
    startPolling();
  }

  return () => {
    stopPolling();
    unsubscribeLive?.();
  };
}

export function subscribeRemoteTicketsSSE(
  onTickets: (tickets: Ticket[]) => void,
  onError?: () => void,
): () => void {
  return subscribeToSseStream({
    path: '/api/v1/tickets/stream',
    onPayload: (payload) => {
      const raw = (payload as { tickets?: unknown } | null)?.tickets;
      if (!Array.isArray(raw)) {
        return;
      }
      const tickets = raw
        .map((entry) =>
          toTicket((entry ?? {}) as Parameters<typeof toTicket>[0]),
        )
        .filter((ticket): ticket is Ticket => ticket !== null);
      onTickets(tickets);
    },
    onError,
    getAuthToken: currentTokenOrNull,
  });
}
