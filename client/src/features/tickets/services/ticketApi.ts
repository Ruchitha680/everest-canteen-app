import {
  ApiError,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
} from '../../../services/api/apiClient';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import strings from '../../../constants/strings.json';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { formatOrderTimestamp } from '../../orders/components/OrderCard/formatOrderTimestamp';
import type {
  Ticket,
  TicketCategoryId,
  TicketEditDraft,
  TicketDraft,
  TicketFilters,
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
    time: createdAt ? formatOrderTimestamp(createdAt) : strings.common.justNow,
    createdAt,
    raisedByUid: typeof doc.uid === 'string' ? doc.uid : '',
    raisedByRole: doc.raisedByRole === 'chef' ? 'chef' : 'user',
    raisedByName:
      typeof doc.raisedByName === 'string' && doc.raisedByName.length > 0
        ? doc.raisedByName
        : strings.common.unknownCustomer,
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

function ticketListPath(filters?: TicketFilters): string {
  if (!filters) {
    return '/api/v1/tickets';
  }
  const params: string[] = [];
  if (filters.status) {
    params.push(`status=${encodeURIComponent(filters.status)}`);
  }
  if (filters.category) {
    params.push(`category=${encodeURIComponent(filters.category)}`);
  }
  return params.length > 0
    ? `/api/v1/tickets?${params.join('&')}`
    : '/api/v1/tickets';
}

export function fetchTickets(
  filters?: TicketFilters,
): Promise<Ticket[] | null> {
  return request(async (token) =>
    parseTickets(
      await apiGet<unknown>(ticketListPath(filters), {
        authToken: token,
      }),
    ),
  );
}

export function fetchTicketDetails(ticketId: string): Promise<Ticket | null> {
  return request(async (token) =>
    parseTicket(
      await apiGet<unknown>(`/api/v1/tickets/${encodeURIComponent(ticketId)}`, {
        authToken: token,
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

export function resolveTicketRequest(ticketId: string): Promise<Ticket | null> {
  return request(async (token) =>
    parseTicket(
      await apiPost<unknown>(
        `/api/v1/tickets/${encodeURIComponent(ticketId)}/resolve`,
        {},
        { authToken: token },
      ),
    ),
  );
}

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
