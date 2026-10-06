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
  deleteTicketRequest,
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
  reportTicket: (draft: TicketDraft) => Promise<boolean>;
  
  setReportFormOpen: (open: boolean, editingTicketId?: string | null) => void;
  updateTicket: (ticketId: string, draft: TicketEditDraft) => Promise<boolean>;
  resolveTicket: (ticketId: string) => Promise<boolean>;
  deleteTicket: (ticketId: string) => Promise<boolean>;
}

const TicketsDataContext = createContext<TicketsDataContextValue | undefined>(
  undefined,
);

export function TicketsDataProvider({ children }: { children: ReactNode }) {
  const { role, uid, getIdToken } = useSession();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const isChef = role === 'chef';

  
  
  
  const ticketsRef = useRef<Ticket[]>([]);
  const [reportFormOpen, setReportFormOpenState] = useState(false);
  const reportFormOpenRef = useRef(false);

  
  interface PendingHiddenTicket {
    id: string;
    ticket: Ticket | null;
    current: Ticket | null;
  }
  const pendingHiddenRef = useRef<PendingHiddenTicket | null>(null);

  const applyTicketList = useCallback(
    (updater: (current: Ticket[]) => Ticket[]) => {
      setTickets((current) => {
        const next = updater(current);
        ticketsRef.current = next;
        return next;
      });
    },
    [],
  );

  const setReportFormOpen = useCallback(
    (open: boolean, editingTicketId?: string | null) => {
      reportFormOpenRef.current = open;
      if (open && editingTicketId) {
        const current =
          ticketsRef.current.find((ticket) => ticket.id === editingTicketId) ??
          null;
        pendingHiddenRef.current = {
          id: editingTicketId,
          ticket: null,
          current,
        };
      }
      setReportFormOpenState(open);
    },
    [],
  );

  
  
  useEffect(() => {
    if (!remoteSyncEnabled() || !uid) {
      return undefined;
    }
    let active = true;
    const applyRemote = async (remote: Ticket[]): Promise<void> => {
      if (!active) {
        return;
      }
      try {
        const token = await getIdToken();
        let resolved = await resolveUnknownNames(remote, token ?? undefined);
        
        
        
        
        
        
        if (reportFormOpenRef.current && uid) {
          if (!pendingHiddenRef.current) {
            const visibleIds = new Set(ticketsRef.current.map((t) => t.id));
            const selfNew = resolved.find(
              (ticket) =>
                ticket.raisedByUid === uid && !visibleIds.has(ticket.id),
            );
            if (selfNew) {
              pendingHiddenRef.current = {
                id: selfNew.id,
                ticket: selfNew,
                current: null,
              };
            }
          }
          const pending = pendingHiddenRef.current;
          if (pending) {
            const frozen = pending.current;
            if (frozen) {
              resolved = resolved.map((ticket) =>
                ticket.id === pending.id ? frozen : ticket,
              );
            } else {
              resolved = resolved.filter((ticket) => ticket.id !== pending.id);
            }
          }
        }
        applyTicketList(() => resolved);
      } catch {}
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
      unsubscribe();
    };
  }, [isChef, uid, applyTicketList, getIdToken]);

  const revealCreatedTicket = useCallback(
    (created: Ticket) => {
      applyTicketList((current) => applyTicketUpdate(current, created));
      getIdToken()
        .then((token) =>
          resolveUnknownNames([created], token ?? undefined).then(
            (resolved) => {
              if (resolved[0]?.raisedByName !== created.raisedByName) {
                applyTicketList((current) =>
                  applyTicketUpdate(current, resolved[0]!),
                );
              }
            },
          ),
        )
        .catch(() => undefined);
    },
    [applyTicketList, getIdToken],
  );

  
  
  
  
  useEffect(() => {
    if (reportFormOpen) {
      return;
    }
    const pending = pendingHiddenRef.current;
    if (!pending) {
      return;
    }
    pendingHiddenRef.current = null;
    if (pending.ticket) {
      revealCreatedTicket(pending.ticket);
    }
  }, [reportFormOpen, revealCreatedTicket]);

  const reportTicket = useCallback(
    async (draft: TicketDraft) => {
      const created = await createTicketRequest(draft).catch(() => null);
      if (!created) {
        return false;
      }
      if (reportFormOpenRef.current) {
        
        
        
        pendingHiddenRef.current = {
          id: created.id,
          ticket: created,
          current: null,
        };
        applyTicketList((current) =>
          current.filter((ticket) => ticket.id !== created.id),
        );
      } else {
        revealCreatedTicket(created);
      }
      return true;
    },
    [applyTicketList, revealCreatedTicket],
  );

  const updateTicket = useCallback(
    async (ticketId: string, draft: TicketEditDraft) => {
      const updated = await updateTicketRequest(ticketId, draft).catch(
        () => null,
      );
      if (!updated) {
        return false;
      }
      if (reportFormOpenRef.current) {
        
        
        pendingHiddenRef.current = {
          id: updated.id,
          ticket: updated,
          current: pendingHiddenRef.current?.current ?? null,
        };
        return true;
      }
      applyTicketList((current) => applyTicketUpdate(current, updated));
      getIdToken()
        .then((token) =>
          resolveUnknownNames([updated], token ?? undefined).then(
            (resolved) => {
              if (resolved[0]?.raisedByName !== updated.raisedByName) {
                applyTicketList((current) =>
                  applyTicketUpdate(current, resolved[0]!),
                );
              }
            },
          ),
        )
        .catch(() => undefined);
      return true;
    },
    [applyTicketList, getIdToken],
  );

  const resolveTicket = useCallback(
    async (ticketId: string) => {
      const resolved = await resolveTicketRequest(ticketId, isChef).catch(
        () => null,
      );
      if (!resolved) {
        return false;
      }
      applyTicketList((current) => applyTicketUpdate(current, resolved));
      return true;
    },
    [applyTicketList, isChef],
  );

  const deleteTicket = useCallback(
    async (ticketId: string) => {
      const result = await deleteTicketRequest(ticketId).catch(() => null);
      if (!result) {
        return false;
      }
      applyTicketList((current) =>
        current.filter((ticket) => ticket.id !== ticketId),
      );
      return true;
    },
    [applyTicketList],
  );

  const value = useMemo(
    () => ({
      tickets: sortTickets(tickets),
      reportTicket,
      setReportFormOpen,
      updateTicket,
      resolveTicket,
      deleteTicket,
    }),
    [
      tickets,
      reportTicket,
      setReportFormOpen,
      updateTicket,
      resolveTicket,
      deleteTicket,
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
