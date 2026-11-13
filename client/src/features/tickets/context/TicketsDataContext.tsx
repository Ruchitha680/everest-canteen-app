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
import { logger } from '../../../utils/logger';
import {
  createTicketRequest,
  deleteTicketRequest,
  resolveTicketRequest,
  updateTicketRequest,
} from '../services/ticketApi';
import { subscribeToTicketUpdates } from '../services/ticketsRealtime';
import {
  applyTicketUpdate,
  matchesFilters,
  resolveUnknownNames,
  sortTicketsNewestFirst,
} from '../services/ticketService';
import type {
  Ticket,
  TicketDraft,
  TicketEditDraft,
  TicketFilters,
} from '../types';

interface TicketsDataContextValue {
  tickets: Ticket[];
  isLoading: boolean;
  filters: TicketFilters;
  setFilters: (update: Partial<TicketFilters>) => void;
  reportTicket: (draft: TicketDraft) => Promise<boolean>;

  setReportFormOpen: (open: boolean, editingTicketId?: string | null) => void;
  updateTicket: (ticketId: string, draft: TicketEditDraft) => Promise<boolean>;
  resolveTicket: (ticketId: string) => Promise<boolean>;
  deleteTicket: (ticketId: string) => Promise<boolean>;
}

const TicketsDataContext = createContext<TicketsDataContextValue | undefined>(
  undefined,
);

let warnedSnapshotApplyFailed = false;

export function TicketsDataProvider({
  children,
  enabled = true,
}: {
  children: ReactNode;
  enabled?: boolean;
}) {
  const { uid, getIdToken } = useSession();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filters, setFiltersState] = useState<TicketFilters>({
    status: 'Open',
    category: 'electrician',
  });

  const ticketsRef = useRef<Ticket[]>([]);
  const filtersRef = useRef<TicketFilters>(filters);
  filtersRef.current = filters;
  const hasLoadedRef = useRef(false);
  const lastFiltersRef = useRef(filters);
  const lastUidRef = useRef(uid);

  const setFilters = useCallback((update: Partial<TicketFilters>) => {
    const current = filtersRef.current;
    const next = { ...current, ...update };
    if (next.status === current.status && next.category === current.category) {
      return;
    }
    filtersRef.current = next;
    setFiltersState(next);
  }, []);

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
    if (!enabled) {
      setIsLoading(false);
      return undefined;
    }
    if (!remoteSyncEnabled() || !uid) {
      setIsLoading(false);
      return undefined;
    }
    let active = true;
    const filtersChanged = lastFiltersRef.current !== filters;
    const uidChanged = lastUidRef.current !== uid;
    lastFiltersRef.current = filters;
    lastUidRef.current = uid;
    if (uidChanged) {
      hasLoadedRef.current = false;
    }
    if (!hasLoadedRef.current || filtersChanged || uidChanged) {
      setIsLoading(true);
    }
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
                ticket.raisedByUid === uid &&
                !visibleIds.has(ticket.id) &&
                matchesFilters(ticket, filters),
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

        applyTicketList(() =>
          sortTicketsNewestFirst(
            resolved.filter((ticket) => matchesFilters(ticket, filters)),
          ),
        );
        hasLoadedRef.current = true;
        setIsLoading(false);
      } catch (error) {
        setIsLoading(false);
        if (!warnedSnapshotApplyFailed) {
          warnedSnapshotApplyFailed = true;
          logger.warn(
            'Ticket snapshot could not be applied: keeping the previous list ' +
              'until the next snapshot succeeds.',
            error,
          );
        }
      }
    };
    const unsubscribe = subscribeToTicketUpdates((next) => {
      void applyRemote(next);
    }, filters);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [filters, uid, applyTicketList, getIdToken, enabled]);

  const applyVisibleTicket = useCallback(
    (updated: Ticket) => {
      applyTicketList((current) =>
        matchesFilters(updated, filtersRef.current)
          ? applyTicketUpdate(current, updated)
          : current.filter((ticket) => ticket.id !== updated.id),
      );
    },
    [applyTicketList],
  );

  const revealCreatedTicket = useCallback(
    (created: Ticket) => {
      applyVisibleTicket(created);
      getIdToken()
        .then((token) =>
          resolveUnknownNames([created], token ?? undefined).then(
            (resolved) => {
              if (resolved[0]?.raisedByName !== created.raisedByName) {
                applyVisibleTicket(resolved[0]!);
              }
            },
          ),
        )
        .catch(() => undefined);
    },
    [applyVisibleTicket, getIdToken],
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
      setFilters({ status: 'Open', category: created.category });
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
    [applyTicketList, revealCreatedTicket, setFilters],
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
      applyVisibleTicket(updated);
      getIdToken()
        .then((token) =>
          resolveUnknownNames([updated], token ?? undefined).then(
            (resolved) => {
              if (resolved[0]?.raisedByName !== updated.raisedByName) {
                applyVisibleTicket(resolved[0]!);
              }
            },
          ),
        )
        .catch(() => undefined);
      return true;
    },
    [applyVisibleTicket, getIdToken],
  );

  const resolveTicket = useCallback(
    async (ticketId: string) => {
      const resolved = await resolveTicketRequest(ticketId).catch(() => null);
      if (!resolved) {
        return false;
      }
      applyVisibleTicket(resolved);
      return true;
    },
    [applyVisibleTicket],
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
      tickets,
      isLoading,
      filters,
      setFilters,
      reportTicket,
      setReportFormOpen,
      updateTicket,
      resolveTicket,
      deleteTicket,
    }),
    [
      tickets,
      isLoading,
      filters,
      setFilters,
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
