import type { Express } from 'express';
import http from 'node:http';
import { createApp } from './app';
import { listTicketsForViewer } from './services/ticketService';
import { emitTicketsChange } from './services/ticketsEvents';
import type { TicketsListResponse } from './types/ticket';

jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: mockVerifyIdToken }),
}));
jest.mock('./config/firebase', () => ({ ensureFirebaseAdminApp: jest.fn() }));
jest.mock('./services/ticketService', () => ({
  deleteOwnTicket: jest.fn(),
  editOwnTicket: jest.fn(),
  getTicketDetails: jest.fn(),
  listTicketsForViewer: jest.fn(),
  purgeResolvedTickets: jest.fn(),
  reportTicket: jest.fn(),
  resolveTicketAsChef: jest.fn(),
  TicketValidationError: class TicketValidationError extends Error {},
  TicketNotFoundError: class TicketNotFoundError extends Error {},
  TicketAccessDeniedError: class TicketAccessDeniedError extends Error {},
  TicketStateConflictError: class TicketStateConflictError extends Error {},
}));

const mockVerifyIdToken = jest.fn();
const mockListTicketsForViewer = jest.mocked(listTicketsForViewer);

const USER_HEADER = { Authorization: 'Bearer user-token' };

const TICKETS: TicketsListResponse = {
  tickets: [
    {
      ticketId: 'TKT-123456',
      uid: 'user-1',
      raisedByRole: 'user',
      raisedByName: 'Alice',
      title: 'Lights not working',
      location: 'Hall 2',
      category: 'electrician',
      description: 'Tube light flickering',
      status: 'Open',
      createdAt: '2026-08-24T03:00:00.000Z',
      updatedAt: '2026-08-24T03:00:00.000Z',
    },
  ],
};

describe('/api/v1/tickets/stream contract', () => {
  const ORIGINAL_ENV = { ...process.env };
  let app: Express;
  let server: http.Server;

  beforeAll(() => {
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
    process.env.CHEF_EMAIL = 'chef@everest.engineering';
    app = createApp();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  beforeEach(async () => {
    mockVerifyIdToken.mockReset().mockResolvedValue({ uid: 'user-1' });
    mockListTicketsForViewer.mockReset().mockResolvedValue(TICKETS);
    if (server?.listening) {
      await new Promise((resolve) => server.close(resolve));
    }
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
  });

  afterEach(async () => {
    server?.closeAllConnections();
    if (server?.listening) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  function getPort(): number {
    return (server.address() as import('net').AddressInfo).port;
  }

  interface SseClient {
    received: string[];
    destroy: () => void;
  }

  function openSse(
    path: string,
    headers: Record<string, string>,
  ): Promise<SseClient> {
    return new Promise((resolve) => {
      const received: string[] = [];
      let buffer = '';
      const req = http.request(
        `http://127.0.0.1:${getPort()}${path}`,
        { method: 'GET', headers },
        (res) => {
          res.on('data', (chunk: Buffer) => {
            buffer += chunk.toString();
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';
            for (const line of lines) {
              if (line.startsWith('data: ')) {
                received.push(line.slice(6));
              }
            }
          });
        },
      );
      req.on('error', () => undefined);
      req.end();
      resolve({ received, destroy: () => req.destroy() });
    });
  }

  function waitFor(
    received: string[],
    predicate: (payload: string, index: number) => boolean,
    timeoutMs = 2000,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const tick = (): void => {
        if (received.some((payload, index) => predicate(payload, index))) {
          resolve();
          return;
        }
        if (Date.now() - start > timeoutMs) {
          reject(new Error('timed out waiting for SSE payload'));
          return;
        }
        setTimeout(tick, 20);
      };
      tick();
    });
  }

  it('returns 401 without a bearer token', (done) => {
    const req = http.request(
      `http://127.0.0.1:${getPort()}/api/v1/tickets/stream`,
      { method: 'GET' },
      (res) => {
        expect(res.statusCode).toBe(401);
        res.resume();
        done();
      },
    );
    req.on('error', done);
    req.end();
  });

  it('pushes the ticket queue on connect', async () => {
    mockListTicketsForViewer.mockResolvedValue(TICKETS);
    const client = await openSse('/api/v1/tickets/stream', USER_HEADER);
    try {
      await waitFor(client.received, (raw) => {
        const payload = JSON.parse(raw) as { tickets?: unknown[] };
        return Array.isArray(payload.tickets) && payload.tickets.length === 1;
      });
      expect(mockListTicketsForViewer).toHaveBeenCalledWith('user-1', false);
    } finally {
      client.destroy();
    }
  });

  it('re-pushes the ticket queue when a ticket changes', async () => {
    mockListTicketsForViewer.mockResolvedValue(TICKETS);
    const client = await openSse('/api/v1/tickets/stream', USER_HEADER);
    try {
      await waitFor(client.received, (raw) => {
        const payload = JSON.parse(raw) as { tickets?: unknown[] };
        return Array.isArray(payload.tickets) && payload.tickets.length === 1;
      });
      const before = client.received.length;

      emitTicketsChange();
      await waitFor(client.received, (raw, index) => {
        if (index < before) {
          return false;
        }
        const payload = JSON.parse(raw) as { tickets?: unknown[] };
        return Array.isArray(payload.tickets) && payload.tickets.length === 1;
      });
    } finally {
      client.destroy();
    }
  });

  it('passes status and category filters through to the list', async () => {
    mockListTicketsForViewer.mockResolvedValue(TICKETS);
    const client = await openSse(
      '/api/v1/tickets/stream?status=Resolved&category=plumber',
      USER_HEADER,
    );
    try {
      await waitFor(client.received, (raw) => {
        const payload = JSON.parse(raw) as { tickets?: unknown[] };
        return Array.isArray(payload.tickets);
      });
      expect(mockListTicketsForViewer).toHaveBeenCalledWith('user-1', false, {
        status: 'Resolved',
        category: 'plumber',
      });
    } finally {
      client.destroy();
    }
  });
});
