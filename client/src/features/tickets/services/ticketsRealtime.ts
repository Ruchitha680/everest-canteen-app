import { Platform } from 'react-native';
import { collection, onSnapshot, query } from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import { subscribeToSseStream } from '../../../services/api/sseClient';
import { logger } from '../../../utils/logger';
import { remoteSyncEnabled} from '../../menu/services/menuApi';
import { currentTokenOrNull, fetchTickets, toTicket } from './ticketApi';
import type { Ticket, TicketFilters } from '../types';

export const TICKETS_POLL_INTERVAL_MS = 5000;

<<<<<<< HEAD
function streamPath(filters?: TicketFilters): string {
  if (!filters) {
    return '/api/v1/tickets/stream';
  }
  const params: string[] = [];
  if (filters.status) {
    params.push(`status=${encodeURIComponent(filters.status)}`);
  }
  if (filters.category) {
    params.push(`category=${encodeURIComponent(filters.category)}`);
  }
  return params.length > 0
    ? `/api/v1/tickets/stream?${params.join('&')}`
    : '/api/v1/tickets/stream';
}

function realtimeTicketsSupported(): boolean {
=======
let warnedPollRefreshFailed = false;

export function realtimeTicketsSupported(): boolean {
>>>>>>> d1a3b93b (chore: log ticket refresh and name lookup failures)
  return Platform.OS === 'web' && remoteSyncEnabled();
}

function realtimeTicketsSSESupported(): boolean {
  return Platform.OS !== 'web' && remoteSyncEnabled();
}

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
  filters: TicketFilters | undefined,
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
      const remote = await fetchTickets(filters);
      if (remote) {
        onTickets(remote);
      }
    } catch (error) {
      if (!warnedPollRefreshFailed) {
        warnedPollRefreshFailed = true;
        logger.warn(
          'Ticket polling refresh failed: the ticket list stays on the last ' +
            'known copy until a refresh succeeds.',
          error,
        );
      }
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
    unsubscribeLive = subscribeRemoteTickets(onTickets, () => undefined);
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
        filters,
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

function subscribeRemoteTicketsSSE(
  filters: TicketFilters | undefined,
  onTickets: (tickets: Ticket[]) => void,
  onError?: () => void,
): () => void {
  return subscribeToSseStream({
    path: streamPath(filters),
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
