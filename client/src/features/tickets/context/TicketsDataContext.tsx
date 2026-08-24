import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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
import { applyTicketUpdate } from '../services/ticketService';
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
}

/**
 * Shared ticket collection for both roles. State is fully server-driven
 * (spec 010): the initial list loads from the API and stays live through the
 * snapshot/poll subscription in ticketsRealtime; mutation responses merge in
 * immediately so the actor sees their own change without waiting for sync.
 */
const TicketsDataContext = createContext<TicketsDataContextValue | undefined>(
  undefined,
);

export function TicketsDataProvider({ children }: { children: ReactNode }) {
  const { role, uid } = useSession();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const isChef = role === 'chef';

  // Live list for the current viewer; no session or remote sync means an
  // intentionally empty collection (no static seed data).
  useEffect(() => {
    if (!remoteSyncEnabled() || !uid) {
      return undefined;
    }
    let active = true;
    void fetchTickets(isChef)
      .then((remote) => {
        if (active && remote) {
          setTickets(remote);
        }
      })
      .catch(() => undefined);
    const unsubscribe = subscribeToTicketUpdates(
      { isChef, sessionUid: uid },
      (next) => {
        if (active) {
          setTickets(next);
        }
      },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [isChef, uid]);

  const reportTicket = useCallback(async (draft: TicketDraft) => {
    const created = await createTicketRequest(draft).catch(() => null);
    if (!created) {
      return false;
    }
    setTickets((current) => applyTicketUpdate(current, created));
    return true;
  }, []);

  const updateTicket = useCallback(
    async (ticketId: string, draft: TicketEditDraft) => {
      const updated = await updateTicketRequest(ticketId, draft).catch(
        () => null,
      );
      if (!updated) {
        return false;
      }
      setTickets((current) => applyTicketUpdate(current, updated));
      return true;
    },
    [],
  );

  const resolveTicket = useCallback(
    async (ticketId: string) => {
      const resolved = await resolveTicketRequest(ticketId, isChef).catch(
        () => null,
      );
      if (!resolved) {
        return false;
      }
      setTickets((current) => applyTicketUpdate(current, resolved));
      return true;
    },
    [isChef],
  );

  const value = useMemo(
    () => ({
      tickets,
      reportTicket,
      updateTicket,
      resolveTicket,
    }),
    [tickets, reportTicket, updateTicket, resolveTicket],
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
