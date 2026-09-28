import { ALL_CATEGORY_ID, type Ticket, type TicketStatus } from '../types';
import { resolveNamesBatch } from './userNameResolver';

export function sortTickets(tickets: Ticket[]): Ticket[] {
  return [...tickets].sort((a, b) => {
    const aOpen = a.status === 'Open' ? 0 : 1;
    const bOpen = b.status === 'Open' ? 0 : 1;
    if (aOpen !== bOpen) {
      return aOpen - bOpen;
    }
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bTime - aTime;
  });
}

export function ticketsForCategory(
  tickets: Ticket[],
  categoryId: string,
): Ticket[] {
  if (categoryId === ALL_CATEGORY_ID) {
    return tickets;
  }
  return tickets.filter((ticket) => ticket.category === categoryId);
}

export function ticketsForStatus(
  tickets: Ticket[],
  status: TicketStatus,
): Ticket[] {
  return tickets.filter((ticket) => ticket.status === status);
}

export function applyTicketUpdate(
  tickets: Ticket[],
  updated: Ticket,
): Ticket[] {
  const index = tickets.findIndex((ticket) => ticket.id === updated.id);
  if (index === -1) {
    return [updated, ...tickets];
  }
  const next = [...tickets];
  next[index] = updated;
  return next;
}

const UNKNOWN_MEMBER = 'Unknown member';

export async function resolveUnknownNames(
  tickets: Ticket[],
  token?: string,
): Promise<Ticket[]> {
  const needs = new Set<string>();
  for (const t of tickets) {
    if (t.raisedByName === UNKNOWN_MEMBER && t.raisedByUid) {
      needs.add(t.raisedByUid);
    }
  }
  if (needs.size === 0) {
    return tickets;
  }
  const names = await resolveNamesBatch([...needs], token);
  let changed = false;
  const next = tickets.map((t) => {
    if (t.raisedByName !== UNKNOWN_MEMBER) {
      return t;
    }
    const resolved = names.get(t.raisedByUid);
    if (!resolved || resolved === UNKNOWN_MEMBER) {
      return t;
    }
    changed = true;
    return { ...t, raisedByName: resolved };
  });
  return changed ? next : tickets;
}
