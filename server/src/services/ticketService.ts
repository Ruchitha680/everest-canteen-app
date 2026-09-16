import { randomInt } from 'node:crypto';

import {
  claimTicketNotification,
  createTicket,
  deleteResolvedTicketAtomically,
  deleteTicketById,
  getTicketById,
  getUserContact,
  getUserDisplayName,
  listAllTickets,
  listTicketIdsByStatus,
  patchTicketRaisedByName,
  resolveOpenTicketAtomically,
  ticketIdExists,
  updateTicketFields,
  type AtomicTicketOutcome,
} from '../models/ticketModel';
import {
  sendTicketRaisedNotification,
  sendTicketResolvedNotification,
} from './notificationService';
import { emitTicketsChange } from './ticketsEvents';
import type {
  TicketCategoryId,
  TicketDocument,
  TicketResponse,
  TicketsListResponse,
} from '../types/ticket';

export class TicketValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TicketValidationError';
  }
}

export class TicketNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TicketNotFoundError';
  }
}

export class TicketAccessDeniedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TicketAccessDeniedError';
  }
}

/** Open-only lifecycle violations: editing or resolving a Resolved ticket. */
export class TicketStateConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TicketStateConflictError';
  }
}

const TICKET_CATEGORIES: TicketCategoryId[] = [
  'electrician',
  'plumber',
  'cleaner',
  'other',
];

const MAX_TITLE_LENGTH = 50;
const MAX_LOCATION_LENGTH = 50;
const MAX_TICKET_ID_ATTEMPTS = 5;

interface RawTicketFields {
  title?: unknown;
  location?: unknown;
  category?: unknown;
  description?: unknown;
}

function readTrimmed(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Shared create/update field validation: trims the inputs and enforces the
 * required fields plus the fixed category set. Returns the clean values.
 */
function parseTicketFields(raw: unknown): {
  title: string;
  location: string;
  category: TicketCategoryId;
} {
  const body = (raw ?? {}) as RawTicketFields;
  const title = readTrimmed(body.title);
  const location = readTrimmed(body.location);
  const category = readTrimmed(body.category);

  if (!title || !location) {
    throw new TicketValidationError('Title and location are required');
  }
  if (title.length > MAX_TITLE_LENGTH) {
    throw new TicketValidationError(
      `Title must be ${MAX_TITLE_LENGTH} characters or fewer`,
    );
  }
  if (location.length > MAX_LOCATION_LENGTH) {
    throw new TicketValidationError(
      `Location must be ${MAX_LOCATION_LENGTH} characters or fewer`,
    );
  }
  if (!TICKET_CATEGORIES.includes(category as TicketCategoryId)) {
    throw new TicketValidationError('Unknown ticket category');
  }
  return { title, location, category: category as TicketCategoryId };
}

function readOptionalDescription(raw: unknown): string {
  const description = readTrimmed(((raw ?? {}) as RawTicketFields).description);
  return description;
}

async function mintTicketId(): Promise<string> {
  for (let attempt = 0; attempt < MAX_TICKET_ID_ATTEMPTS; attempt += 1) {
    const candidate = `TKT-${randomInt(100000, 1000000)}`;
    if (!(await ticketIdExists(candidate))) {
      return candidate;
    }
  }
  throw new Error('Unable to allocate a unique ticket reference');
}

export async function reportTicket(
  uid: string,
  raisedByRole: 'user' | 'chef',
  rawBody: unknown,
): Promise<TicketResponse> {
  const fields = parseTicketFields(rawBody);
  const description = readOptionalDescription(rawBody);
  const now = new Date().toISOString();
  const document: TicketDocument = {
    ticketId: await mintTicketId(),
    uid,
    raisedByRole,
    raisedByName: await getUserDisplayName(uid),
    ...fields,
    description,
    status: 'Open',
    createdAt: now,
    updatedAt: now,
  };
  await createTicket(document);
  emitTicketsChange();
  if (raisedByRole === 'user') {
    try {
      const claimed = await claimTicketNotification(document.ticketId);
      if (claimed) {
        await sendTicketRaisedNotification(document);
      }
    } catch (error) {
      console.error(
        `[Ticket] Failed to notify Chef for ${document.ticketId}`,
        error,
      );
    }
  }
  return { ticket: document };
}

function sortByNewest(tickets: TicketDocument[]): void {
  tickets.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

const UNKNOWN_MEMBER = 'Unknown member';

async function ensureRaisedByName(
  ticket: TicketDocument,
): Promise<TicketDocument> {
  if (ticket.raisedByName === UNKNOWN_MEMBER || !ticket.raisedByName) {
    const name = await getUserDisplayName(ticket.uid);
    await patchTicketRaisedByName(ticket.ticketId, name);
    return { ...ticket, raisedByName: name };
  }
  return ticket;
}

/** Every member sees every ticket (team-wide queue), newest first. */
export async function listTicketsForViewer(
  _uid: string,
  _isChef: boolean,
): Promise<TicketsListResponse> {
  const tickets = await listAllTickets();
  const resolved = await Promise.all(tickets.map(ensureRaisedByName));
  sortByNewest(resolved);
  return { tickets: resolved };
}

async function requireVisibleTicket(
  ticketId: string,
  uid: string,
  isChef: boolean,
): Promise<TicketDocument> {
  const ticket = await getTicketById(ticketId);
  if (!ticket) {
    throw new TicketNotFoundError('Ticket not found');
  }
  if (!isChef && ticket.uid !== uid) {
    throw new TicketAccessDeniedError('You can only access your own tickets');
  }
  return ticket;
}

/** Any member may open any ticket's details (team-wide visibility). */
export async function getTicketDetails(
  ticketId: string,
  _uid: string,
  _isChef: boolean,
): Promise<TicketResponse> {
  const ticket = await getTicketById(ticketId);
  if (!ticket) {
    throw new TicketNotFoundError('Ticket not found');
  }
  return { ticket: await ensureRaisedByName(ticket) };
}

/**
 * Owner-only edit of an Open ticket's Title/Location/Category. Description and
 * status are intentionally immutable after creation.
 */
export async function editOwnTicket(
  ticketId: string,
  uid: string,
  rawBody: unknown,
): Promise<TicketResponse> {
  const ticket = await requireVisibleTicket(ticketId, uid, false);
  if (ticket.status !== 'Open') {
    throw new TicketStateConflictError(
      'Resolved tickets can no longer be edited',
    );
  }
  const fields = parseTicketFields(rawBody);
  const description = readOptionalDescription(rawBody);
  await updateTicketFields(ticketId, { ...fields, description });
  emitTicketsChange();
  const updated = {
    ...ticket,
    ...fields,
    description,
    updatedAt: new Date().toISOString(),
  };
  return { ticket: await ensureRaisedByName(updated) };
}

/**
 * Owner-only permanent deletion of a ticket. Enforcing ownership here (via
 * requireVisibleTicket) means a user can never remove a ticket raised by
 * someone else, even if they somehow reach the endpoint.
 * Only unresolved (Open) tickets can be deleted by the owner.
 */
export async function deleteOwnTicket(
  ticketId: string,
  uid: string,
): Promise<{ deleted: true }> {
  const ticket = await requireVisibleTicket(ticketId, uid, false);
  if (ticket.status === 'Resolved') {
    throw new TicketStateConflictError('Resolved tickets cannot be deleted');
  }
  await deleteTicketById(ticketId);
  emitTicketsChange();
  return { deleted: true };
}

function outcomeToTicket(
  ticketId: string,
  outcome: AtomicTicketOutcome,
): TicketResponse {
  switch (outcome.kind) {
    case 'missing':
      throw new TicketNotFoundError('Ticket not found');
    case 'wrong-status':
      throw new TicketStateConflictError(
        `Ticket is already ${outcome.status.toLowerCase()}`,
      );
    default:
      return {
        ticket:
          outcome.document ??
          ({
            ticketId,
            status: 'Resolved',
          } as TicketDocument),
      };
  }
}

/** Chef-only Open → Resolved transition guarded by a transaction. */
export async function resolveTicketAsChef(
  ticketId: string,
): Promise<TicketResponse> {
  const outcome = await resolveOpenTicketAtomically(ticketId);
  if (outcome.kind === 'applied' && outcome.document) {
    emitTicketsChange();
    const resolved = outcome.document;
    try {
      await sendTicketResolvedNotification(resolved);
    } catch (error) {
      console.error(
        `[Ticket] Failed to notify reporter for ${resolved.ticketId}`,
        error,
      );
    }
  }
  return outcomeToTicket(ticketId, outcome);
}

/**
 * Daily cleanup: removes exactly the tickets whose transaction-read status is
 * still Resolved; per-ticket atomicity means one failure never deletes a
 * ticket that flipped back to Open mid-run.
 */
export async function purgeResolvedTickets(): Promise<number> {
  const candidates = await listTicketIdsByStatus('Resolved');
  let deleted = 0;
  for (const ticketId of candidates) {
    if (await deleteResolvedTicketAtomically(ticketId)) {
      deleted += 1;
    }
  }
  if (deleted > 0) {
    emitTicketsChange();
  }
  return deleted;
}

const MAX_RESOLVE_BATCH = 50;

export interface ResolveContactsResult {
  names: Record<string, string>;
  phones: Record<string, string>;
}

/**
 * Privacy-scoped name/phone resolution (POST /api/v1/users/resolve-names).
 *
 * Members may only resolve their own contact details plus the reporters of
 * tickets they can see, and they only ever receive names — phones are reserved
 * for the chef, who may resolve any uid (orders and kitchen handoff rely on
 * this). Unknown or unauthorized uids are silently omitted rather than
 * rejected, so the caller can never probe which uids resolve to a profile.
 */
export async function resolveTicketMemberContacts(
  uid: string,
  isChef: boolean,
  requestedUids: unknown[],
): Promise<ResolveContactsResult> {
  const clean = Array.from(
    new Set(
      requestedUids.filter(
        (entry): entry is string =>
          typeof entry === 'string' && entry.trim().length > 0,
      ),
    ),
  );

  if (clean.length > MAX_RESOLVE_BATCH) {
    throw new TicketValidationError(
      `Resolve at most ${MAX_RESOLVE_BATCH} uids per request`,
    );
  }

  const names: Record<string, string> = {};
  const phones: Record<string, string> = {};

  if (clean.length === 0) {
    return { names, phones };
  }

  const allowed = new Set<string>(
    isChef ? clean : [uid, ...(await listAllTickets()).map((t) => t.uid)],
  );

  await Promise.all(
    clean.map(async (candidate) => {
      if (!allowed.has(candidate)) {
        return;
      }
      const contact = await getUserContact(candidate);
      if (contact.name) {
        names[candidate] = contact.name;
      }
      if (isChef && contact.phone) {
        phones[candidate] = contact.phone;
      }
    }),
  );

  return { names, phones };
}
