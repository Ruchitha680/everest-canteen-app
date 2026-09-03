import {
  ALL_CATEGORY_ID,
  type Ticket,
  type TicketDraft,
  type TicketStatus,
} from '../types';
import { resolveNamesBatch } from './userNameResolver';

/**
 * Sorts tickets: Open first, then Resolved; within each group, newest first.
 * Returns a new array (never mutates the input).
 */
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

let lastStamp: string | null = null;
let sameStampCount = 0;

/**
 * Builds a new Open ticket ("Just now"). The id is timestamp-based like the
 * menu's custom items; a monotonic suffix guarantees uniqueness even when
 * several tickets are created within the same millisecond.
 */
export function createTicket(draft: TicketDraft, id?: string): Ticket {
  const now = Date.now().toString();
  if (id === undefined) {
    if (now === lastStamp) {
      sameStampCount += 1;
    } else {
      lastStamp = now;
      sameStampCount = 0;
    }
  }
  return {
    id: id ?? (sameStampCount === 0 ? now : `${now}-${sameStampCount}`),
    title: draft.title.trim(),
    location: draft.location.trim(),
    category: draft.category,
    description: draft.description?.trim() ?? '',
    time: 'Just now',
    createdAt: null,
    raisedByUid: '',
    raisedByRole: 'user',
    raisedByName: '',
    status: 'Open',
  };
}

/** Pure status transition: Open → Resolved for exactly one ticket. */
export function resolveTicket(tickets: Ticket[], ticketId: string): Ticket[] {
  let changed = false;
  const next = tickets.map((ticket) => {
    if (ticket.id !== ticketId || ticket.status === 'Resolved') {
      return ticket;
    }
    changed = true;
    return { ...ticket, status: 'Resolved' as const };
  });
  return changed ? next : tickets;
}

/**
 * Pure merge of one server-confirmed ticket (from a mutation response or a
 * realtime snapshot): replaces by id, prepends when unseen. Idempotent, so
 * snapshot and mutation responses can arrive in any order.
 */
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

/**
 * Replaces every "Unknown member" display name with the real name fetched
 * from the server.  The lookup is cached so repeated calls for the same uid
 * are instant.  Only touched tickets are re-rendered; the rest keep their
 * object identity so React skips them.
 */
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
