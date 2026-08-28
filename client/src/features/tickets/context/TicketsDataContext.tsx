import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { useSession } from '../../auth/context/SessionContext';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import {
  createTicketRequest,
  fetchTickets,
  resolveTicketRequest,
  updateTicketRequest,
} from '../services/ticketApi';
import { subscribeToTicketUpdates } from '../services/ticketsRealtime';
import {
  applyTicketUpdate,
  resolveUnknownNames,
  sortTickets,
} from '../services/ticketService';
import type { Ticket, TicketDraft, TicketEditDraft } from '../types';

interface TicketsDataContextValue {
  tickets: Ticket[];
  /**
   * Mutations return whether they persisted; false keeps the caller's form
   * open with an error while the stored data stays untouched (spec 010).
   */
  reportTicket: (draft: TicketDraft) => Promise<boolean>;
  updateTicket: (ticketId: string, draft: TicketEditDraft) => Promise<boolean>;
  resolveTicket: (ticketId: string) => Promise<boolean>;
  /**
   * Chef-only in-app notification state (spec 012): driven by the same
   * realtime ticket stream on both Web and Android, so it does not depend on
   * FCM browser push. True while the Chef has not yet opened the Tickets
   * screen since a new User-raised ticket arrived.
   */
  chefHasUnseenTickets: boolean;
  /** The most recent User-raised ticket that just appeared (banner content). */
  latestChefNotification: Ticket | null;
  /** Clears the in-app banner once its message has been acknowledged. */
  acknowledgeChefNotification: () => void;
  /** Clears the unseen indicator when the Chef opens the Tickets screen. */
  markChefTicketsViewed: () => void;
}

/**
 * Shared ticket collection for both roles. State is fully server-driven
 * (spec 010): the initial list loads from the API and stays live through the
 * snapshot/poll subscription in ticketsRealtime; mutation responses merge in
 * immediately so the actor sees their own change without waiting for sync.
 *
 * For the Chef (spec 012) the same live stream also surfaces an in-app
 * notification the moment a new User-raised ticket appears — no FCM browser
 * dependency, so it works identically on Web and Android.
 */
const TicketsDataContext = createContext<TicketsDataContextValue | undefined>(
  undefined,
);

export function TicketsDataProvider({ children }: { children: ReactNode }) {
  const { role, uid, getIdToken } = useSession();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const isChef = role === 'chef';

  const [chefHasUnseenTickets, setChefHasUnseenTickets] = useState(false);
  const [latestChefNotification, setLatestChefNotification] =
    useState<Ticket | null>(null);

  // Track which ticket ids the Chef has already been shown, so only genuinely
  // new tickets trigger the indicator. The initial load seeds the set (no
  // notification for anything that predates the session).
  const seenTicketIdsRef = useRef<Set<string>>(new Set());
  const initialLoadRef = useRef(true);
  const chefEnabledRef = useRef(false);

  const processTicketsForChef = useCallback((next: Ticket[]): void => {
    if (!chefEnabledRef.current) {
      return;
    }
    if (initialLoadRef.current) {
      initialLoadRef.current = false;
      for (const t of next) {
        seenTicketIdsRef.current.add(t.id);
      }
      return;
    }
    for (const t of next) {
      if (
        t.raisedByRole === 'user' &&
        t.status === 'Open' &&
        !seenTicketIdsRef.current.has(t.id)
      ) {
        seenTicketIdsRef.current.add(t.id);
        setChefHasUnseenTickets(true);
        setLatestChefNotification(t);
      }
    }
  }, []);

  // Live list for the current viewer; no session or remote sync means an
  // intentionally empty collection (no static seed data).
  useEffect(() => {
    if (!remoteSyncEnabled() || !uid) {
      return undefined;
    }
    chefEnabledRef.current = isChef;
    initialLoadRef.current = true;
    let active = true;
    const applyRemote = async (remote: Ticket[]): Promise<void> => {
      if (!active) {
        return;
      }
      try {
        const token = await getIdToken();
        const resolved = await resolveUnknownNames(remote, token ?? undefined);
        processTicketsForChef(resolved);
        setTickets(resolved);
      } catch {
        // Keep the previous ticket list when name resolution fails.
      }
    };
    void fetchTickets(isChef)
      .then(async (remote) => {
        if (active && remote) {
          await applyRemote(remote);
        }
      })
      .catch(() => undefined);
    const unsubscribe = subscribeToTicketUpdates(
      { isChef, sessionUid: uid },
      (next) => {
        void applyRemote(next);
      },
    );
    return () => {
      active = false;
      chefEnabledRef.current = false;
      unsubscribe();
    };
  }, [isChef, uid, processTicketsForChef]);

  const reportTicket = useCallback(
    async (draft: TicketDraft) => {
      const created = await createTicketRequest(draft).catch(
        (error: unknown) => {
          console.error('[TicketsDataContext] reportTicket failed:', error);
          return null;
        },
      );
      if (!created) {
        console.warn(
          '[TicketsDataContext] reportTicket returned no result — check remoteSyncEnabled, auth token, or server',
        );
        return false;
      }
      setTickets((current) => applyTicketUpdate(current, created));
      getIdToken()
        .then((token) =>
          resolveUnknownNames([created], token ?? undefined).then(
            (resolved) => {
              if (resolved[0]?.raisedByName !== created.raisedByName) {
                setTickets((current) =>
                  applyTicketUpdate(current, resolved[0]!),
                );
              }
            },
          ),
        )
        .catch(() => undefined);
      return true;
    },
    [getIdToken],
  );

  const updateTicket = useCallback(
    async (ticketId: string, draft: TicketEditDraft) => {
      const updated = await updateTicketRequest(ticketId, draft).catch(
        (error: unknown) => {
          console.error('[TicketsDataContext] updateTicket failed:', error);
          return null;
        },
      );
      if (!updated) {
        return false;
      }
      setTickets((current) => applyTicketUpdate(current, updated));
      getIdToken()
        .then((token) =>
          resolveUnknownNames([updated], token ?? undefined).then(
            (resolved) => {
              if (resolved[0]?.raisedByName !== updated.raisedByName) {
                setTickets((current) =>
                  applyTicketUpdate(current, resolved[0]!),
                );
              }
            },
          ),
        )
        .catch(() => undefined);
      return true;
    },
    [getIdToken],
  );

  const resolveTicket = useCallback(
    async (ticketId: string) => {
      const resolved = await resolveTicketRequest(ticketId, isChef).catch(
        (error: unknown) => {
          console.error('[TicketsDataContext] resolveTicket failed:', error);
          return null;
        },
      );
      if (!resolved) {
        return false;
      }
      setTickets((current) => applyTicketUpdate(current, resolved));
      return true;
    },
    [isChef],
  );

  const acknowledgeChefNotification = useCallback(() => {
    setLatestChefNotification(null);
  }, []);

  const markChefTicketsViewed = useCallback(() => {
    setChefHasUnseenTickets(false);
  }, []);

  const value = useMemo(
    () => ({
      tickets: sortTickets(tickets),
      reportTicket,
      updateTicket,
      resolveTicket,
      chefHasUnseenTickets,
      latestChefNotification,
      acknowledgeChefNotification,
      markChefTicketsViewed,
    }),
    [
      tickets,
      reportTicket,
      updateTicket,
      resolveTicket,
      chefHasUnseenTickets,
      latestChefNotification,
      acknowledgeChefNotification,
      markChefTicketsViewed,
    ],
  );

  return (
    <TicketsDataContext.Provider value={value}>
      {children}
    </TicketsDataContext.Provider>
  );
}

export function useTicketsData(): TicketsDataContextValue {
  const context = useContext(TicketsDataContext);
  if (!context) {
    throw new Error('useTicketsData must be used within a TicketsDataProvider');
  }
  return context;
}
