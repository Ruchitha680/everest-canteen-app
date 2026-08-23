import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { INITIAL_TICKETS } from '../data/ticketData';
import { createTicket, resolveTicket } from '../services/ticketService';
import type { Ticket, TicketDraft } from '../types';

interface TicketsDataContextValue {
  tickets: Ticket[];
  reportTicket: (draft: TicketDraft) => void;
  resolveTicket: (ticketId: string) => void;
}

/**
 * Single shared ticket collection for both roles (spec 007 FR-012): users
 * report into it, chefs resolve within it. Mounted at the app root so the
 * collection survives tab navigation and role switches during a session.
 */
const TicketsDataContext = createContext<TicketsDataContextValue | undefined>(
  undefined,
);

export function TicketsDataProvider({ children }: { children: ReactNode }) {
  const [tickets, setTickets] = useState<Ticket[]>(INITIAL_TICKETS);

  function reportTicket(draft: TicketDraft): void {
    setTickets((current) => [createTicket(draft), ...current]);
  }

  function resolveTicketById(ticketId: string): void {
    setTickets((current) => resolveTicket(current, ticketId));
  }

  const value = useMemo(
    () => ({
      tickets,
      reportTicket,
      resolveTicket: resolveTicketById,
    }),
    [tickets],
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
