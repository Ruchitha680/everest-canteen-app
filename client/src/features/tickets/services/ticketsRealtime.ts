import { Platform } from 'react-native';
import { collection, onSnapshot, query } from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { currentTokenOrNull, fetchTickets, toTicket } from './ticketApi';
import { subscribeToSseStream } from '../../../services/api/sseClient';
import type { Ticket } from '../types';

export const TICKETS_POLL_INTERVAL_MS = 5000;

/**
 * Firestore snapshots power live updates on web (menu precedent); Android
 * keeps polling the API until a native Firestore client is available. The
 * tickets queue is team-wide: every member follows the whole collection,
 * matching the API list endpoint.
 */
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

/**
 * Single unsubscribe that composes snapshot-or-poll updates for the current
 * viewer. Snapshot drives live updates on web; Android polls the API. On web a
 * failed snapshot just leaves the last list on screen instead of spawning a
 * 5s poll (which would flood the network tab every load); the screen refetches
 * on focus/mount.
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

  let unsubscribeLive: (() => void) | null = null;
  if (realtimeTicketsSupported()) {
    unsubscribeLive = subscribeRemoteTickets(
      options,
      onTickets,
      // Web: a failed snapshot must not fall back to a timer poll.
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
        // SSE failed (network/server down): degrade to the 5-second poll so
        // new/resolved tickets are still picked up.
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

/**
 * Android's live tickets channel via Server-Sent Events. The server pushes
 * the full `{ tickets }` list on connect and on every ticket change. The
 * endpoint is auth-gated, so the current Firebase token is attached.
 */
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
