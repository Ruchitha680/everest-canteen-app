import { ALL_CATEGORY_ID, type Ticket, type TicketFilters } from '../types';
import strings from '../../../constants/strings.json';
import { resolveNamesBatch } from './userNameResolver';

export function matchesFilters(
  ticket: Ticket,
  filters: TicketFilters | undefined,
): boolean {
  if (!filters) {
    return true;
  }
  if (filters.status && ticket.status !== filters.status) {
    return false;
  }
  if (filters.category && filters.category !== ALL_CATEGORY_ID) {
    if (ticket.category !== filters.category) {
      return false;
    }
  }
  return true;
}

export function sortTicketsNewestFirst(tickets: Ticket[]): Ticket[] {
  return [...tickets].sort((a, b) => {
    if (a.createdAt === b.createdAt) {
      return 0;
    }
    if (!a.createdAt) {
      return 1;
    }
    if (!b.createdAt) {
      return -1;
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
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

const MAX_LOCATION_WORDS = 12;

export function truncateLocation(
  location: string,
  maxWords = MAX_LOCATION_WORDS,
): string {
  const words = location.trim().split(/\s+/);
  if (words.length <= maxWords) return location;
  return `${words.slice(0, maxWords).join(' ')}…`;
}

const UNKNOWN_MEMBER = strings.common.unknownCustomer;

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
