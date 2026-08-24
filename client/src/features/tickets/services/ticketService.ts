import type { Ticket, TicketDraft } from '../types';

export function ticketsForCategory(
  tickets: Ticket[],
  categoryId: Ticket['category'],
): Ticket[] {
  return tickets.filter((ticket) => ticket.category === categoryId);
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
