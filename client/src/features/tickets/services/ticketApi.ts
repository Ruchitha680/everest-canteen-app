import {
  ApiError,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
} from '../../../services/api/apiClient';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { formatOrderTimestamp } from '../../orders/components/OrderCard/formatOrderTimestamp';
import type {
  Ticket,
  TicketCategoryId,
  TicketEditDraft,
  TicketDraft,
} from '../types';

const TICKET_CATEGORIES: TicketCategoryId[] = [
  'electrician',
  'plumber',
  'cleaner',
  'other',
];

interface ServerTicket {
  ticketId?: unknown;
  title?: unknown;
  location?: unknown;
  category?: unknown;
  description?: unknown;
  status?: unknown;
  createdAt?: unknown;
  uid?: unknown;
  raisedByRole?: unknown;
  raisedByName?: unknown;
}

/**
 * REST access to the tickets API (spec 010). Like cartApi, every call carries
 * the Firebase ID token; chef-scoped calls additionally send the shared
 * x-menu-write-token guard. Traffic stays gated behind the same remote-sync
 * env flag as menu/cart so plain dev runs never hit the network.
 */
export async function currentTokenOrNull(): Promise<string | null> {
  try {
    const user = getFirebaseAuth().currentUser;
    if (!user) {
      return null;
    }
    return await user.getIdToken();
  } catch {
    return null;
  }
}

function chefHeader(isChef: boolean): Record<string, string> {
  // TEMPORARY pre-auth stub until spec 003 tokens land (menuApi parity).
  const token = process.env.EXPO_PUBLIC_MENU_WRITE_TOKEN?.trim();
  if (!isChef || !token) {
    return {};
  }
  return { 'x-menu-write-token': token };
}

/** Maps one server document onto the UI ticket; null when unusable. */
export function toTicket(doc: ServerTicket): Ticket | null {
  const id = typeof doc.ticketId === 'string' ? doc.ticketId : '';
  const title = typeof doc.title === 'string' ? doc.title : '';
  const location = typeof doc.location === 'string' ? doc.location : '';
  const category =
    TICKET_CATEGORIES.find((entry) => entry === doc.category) ?? null;
  if (!id || !title || !location || !category) {
    return null;
  }
  const createdAt = typeof doc.createdAt === 'string' ? doc.createdAt : null;
  return {
    id,
    title,
    location,
    category,
    description: typeof doc.description === 'string' ? doc.description : '',
    time: createdAt ? formatOrderTimestamp(createdAt) : 'Just now',
    createdAt,
    raisedByUid: typeof doc.uid === 'string' ? doc.uid : '',
    raisedByRole: doc.raisedByRole === 'chef' ? 'chef' : 'user',
    raisedByName:
      typeof doc.raisedByName === 'string' && doc.raisedByName.length > 0
        ? doc.raisedByName
        : 'Unknown member',
    status: doc.status === 'Resolved' ? 'Resolved' : 'Open',
  };
}

function parseTickets(payload: unknown): Ticket[] {
  const raw = (payload as { tickets?: unknown } | null)?.tickets;
  if (!Array.isArray(raw)) {
    throw new ApiError(200, 'UNKNOWN', 'Malformed tickets response');
  }
  return raw
    .map((entry) => toTicket((entry ?? {}) as ServerTicket))
    .filter((entry): entry is Ticket => entry !== null);
}

function parseTicket(payload: unknown): Ticket {
  const raw = (payload as { ticket?: unknown } | null)?.ticket;
  const ticket = toTicket((raw ?? {}) as ServerTicket);
  if (!ticket) {
    throw new ApiError(200, 'UNKNOWN', 'Malformed ticket response');
  }
  return ticket;
}

async function request<T>(
  run: (authToken: string) => Promise<T>,
): Promise<T | null> {
  if (!remoteSyncEnabled()) {
    return null;
  }
  const token = await currentTokenOrNull();
  if (!token) {
    return null;
  }
  try {
    return await run(token);
  } catch (error) {
    throw error instanceof ApiError
      ? error
      : new ApiError(0, 'NETWORK', 'Network request failed');
  }
}

/** Full list for the viewer (own tickets as user, all with chef authority). */
export function fetchTickets(isChef: boolean): Promise<Ticket[] | null> {
  return request(async (token) =>
    parseTickets(
      await apiGet<unknown>('/api/v1/tickets', {
        authToken: token,
        ...chefHeaderOptions(isChef),
      }),
    ),
  );
}

export function fetchTicketDetails(
  ticketId: string,
  isChef: boolean,
): Promise<Ticket | null> {
  return request(async (token) =>
    parseTicket(
      await apiGet<unknown>(`/api/v1/tickets/${encodeURIComponent(ticketId)}`, {
        authToken: token,
        ...chefHeaderOptions(isChef),
      }),
    ),
  );
}

export function createTicketRequest(
  draft: TicketDraft,
): Promise<Ticket | null> {
  return request(async (token) =>
    parseTicket(
      await apiPost<unknown>('/api/v1/tickets', draft, { authToken: token }),
    ),
  );
}

export function updateTicketRequest(
  ticketId: string,
  draft: TicketEditDraft,
): Promise<Ticket | null> {
  return request(async (token) =>
    parseTicket(
      await apiPatch<unknown>(
        `/api/v1/tickets/${encodeURIComponent(ticketId)}`,
        draft,
        { authToken: token },
      ),
    ),
  );
}

export function resolveTicketRequest(
  ticketId: string,
  isChef: boolean,
): Promise<Ticket | null> {
  return request(async (token) =>
    parseTicket(
      await apiPost<unknown>(
        `/api/v1/tickets/${encodeURIComponent(ticketId)}/resolve`,
        {},
        { authToken: token, ...chefHeaderOptions(isChef) },
      ),
    ),
  );
}

/** Permanently deletes the caller's own ticket server-side. */
export function deleteTicketRequest(
  ticketId: string,
): Promise<{ deleted: true } | null> {
  return request(async (token) => {
    const payload = await apiDelete<unknown>(
      `/api/v1/tickets/${encodeURIComponent(ticketId)}`,
      { authToken: token },
    );
    const raw = payload as { deleted?: unknown } | null;
    if (raw?.deleted !== true) {
      throw new ApiError(200, 'UNKNOWN', 'Malformed delete response');
    }
    return { deleted: true };
  });
}

function chefHeaderOptions(isChef: boolean): {
  headers: Record<string, string>;
} {
  return { headers: chefHeader(isChef) };
}
