import type { Express } from 'express';
import http from 'node:http';
import { createApp } from './app';
import { listOrders, listPendingOrders } from './services/orderService';
import { emitOrdersChange } from './services/ordersEvents';
import type { OrdersListResponse } from './types/order';

jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: mockVerifyIdToken }),
}));
jest.mock('./config/firebase', () => ({ ensureFirebaseAdminApp: jest.fn() }));
jest.mock('./services/orderService', () => ({
  confirmPaymentAndCreateOrder: jest.fn(),
  listOrders: jest.fn(),
  listPendingOrders: jest.fn(),
  listCompletedOrders: jest.fn(),
  OrderValidationError: class OrderValidationError extends Error {},
  PaymentNotCapturedError: class PaymentNotCapturedError extends Error {},
}));

const mockVerifyIdToken = jest.fn();
const mockListOrders = jest.mocked(listOrders);
const mockListPendingOrders = jest.mocked(listPendingOrders);

const USER_HEADER = { Authorization: 'Bearer user-token' };
const CHEF_HEADER = { Authorization: 'Bearer chef-token' };

const ORDERS: OrdersListResponse = {
  orders: [
    {
      orderId: 'ORD-2633',
      uid: 'user-1',
      status: 'Confirmed',
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [
        {
          itemId: 'egg-veggie-plate',
          name: 'Egg & Veggie Plate',
          unitPriceRupees: 20,
          quantity: 1,
          lineAmountPaise: 2000,
        },
      ],
      amountPaise: 2000,
      currency: 'INR',
    },
  ],
};

describe('/api/v1/orders/stream & /api/v1/kitchen/orders/stream contract', () => {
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
    mockListOrders.mockReset().mockResolvedValue(ORDERS);
    mockListPendingOrders.mockReset().mockResolvedValue(ORDERS);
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

  describe('user orders stream', () => {
    it('returns 401 without a bearer token', (done) => {
      const req = http.request(
        `http://127.0.0.1:${getPort()}/api/v1/orders/stream`,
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

    it('pushes the signed-in user orders on connect', async () => {
      mockListOrders.mockResolvedValue(ORDERS);
      const client = await openSse('/api/v1/orders/stream', USER_HEADER);
      try {
        await waitFor(client.received, (raw) => {
          const payload = JSON.parse(raw) as { orders?: unknown[] };
          return Array.isArray(payload.orders) && payload.orders.length === 1;
        });
        expect(mockListOrders).toHaveBeenCalledWith('user-1');
      } finally {
        client.destroy();
      }
    });

    it('re-pushes that user orders when their order changes', async () => {
      mockListOrders.mockResolvedValue(ORDERS);
      const client = await openSse('/api/v1/orders/stream', USER_HEADER);
      try {
        await waitFor(client.received, (raw) => {
          const payload = JSON.parse(raw) as { orders?: unknown[] };
          return Array.isArray(payload.orders) && payload.orders.length === 1;
        });
        const before = client.received.length;

        emitOrdersChange({ uid: 'user-1' });
        await waitFor(client.received, (raw, index) => {
          if (index < before) {
            return false;
          }
          const payload = JSON.parse(raw) as { orders?: unknown[] };
          return Array.isArray(payload.orders) && payload.orders.length === 1;
        });
      } finally {
        client.destroy();
      }
    });

    it('ignores order changes belonging to another user', async () => {
      mockListOrders.mockResolvedValue(ORDERS);
      const client = await openSse('/api/v1/orders/stream', USER_HEADER);
      try {
        await waitFor(client.received, (raw) => {
          const payload = JSON.parse(raw) as { orders?: unknown[] };
          return Array.isArray(payload.orders) && payload.orders.length === 1;
        });
        const before = client.received.length;
        mockListOrders.mockClear();

        emitOrdersChange({ uid: 'user-9' });
        await new Promise((resolve) => setTimeout(resolve, 150));
        expect(mockListOrders).not.toHaveBeenCalled();
        expect(client.received.length).toBe(before);
      } finally {
        client.destroy();
      }
    });

    it('passes the view filter through to the list', async () => {
      mockListOrders.mockResolvedValue(ORDERS);
      const client = await openSse(
        '/api/v1/orders/stream?view=delivered',
        USER_HEADER,
      );
      try {
        await waitFor(client.received, (raw) => {
          const payload = JSON.parse(raw) as { orders?: unknown[] };
          return Array.isArray(payload.orders);
        });
        expect(mockListOrders).toHaveBeenCalledWith('user-1', {
          view: 'delivered',
          page: undefined,
          limit: undefined,
        });
      } finally {
        client.destroy();
      }
    });

    it('forwards counts with the stream payload for a view', async () => {
      mockListOrders.mockResolvedValue({
        orders: ORDERS.orders,
        counts: { ongoing: 0, delivered: 1 },
      });
      const client = await openSse(
        '/api/v1/orders/stream?view=ongoing',
        USER_HEADER,
      );
      try {
        await waitFor(client.received, (raw) => {
          const payload = JSON.parse(raw) as {
            orders?: unknown[];
            counts?: { ongoing: number; delivered: number };
          };
          return (
            Array.isArray(payload.orders) &&
            payload.counts?.ongoing === 0 &&
            payload.counts?.delivered === 1
          );
        });
      } finally {
        client.destroy();
      }
    });
  });

  describe('kitchen orders stream', () => {
    it('returns 401 without a bearer token', (done) => {
      const req = http.request(
        `http://127.0.0.1:${getPort()}/api/v1/kitchen/orders/stream`,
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

    it('returns 403 for an authenticated non-chef user', (done) => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'user-1',
        email: 'student@everest.engineering',
      });
      const req = http.request(
        `http://127.0.0.1:${getPort()}/api/v1/kitchen/orders/stream`,
        { method: 'GET', headers: USER_HEADER },
        (res) => {
          expect(res.statusCode).toBe(403);
          res.resume();
          done();
        },
      );
      req.on('error', done);
      req.end();
    });

    it('pushes the pending queue on connect for the chef', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'chef-1',
        email: 'chef@everest.engineering',
      });
      const client = await openSse(
        '/api/v1/kitchen/orders/stream',
        CHEF_HEADER,
      );
      try {
        await waitFor(client.received, (raw) => {
          const payload = JSON.parse(raw) as { orders?: unknown[] };
          return Array.isArray(payload.orders) && payload.orders.length === 1;
        });
        expect(mockListPendingOrders).toHaveBeenCalledTimes(1);
      } finally {
        client.destroy();
      }
    });

    it('re-pushes the pending queue on any order change', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'chef-1',
        email: 'chef@everest.engineering',
      });
      const client = await openSse(
        '/api/v1/kitchen/orders/stream',
        CHEF_HEADER,
      );
      try {
        await waitFor(client.received, (raw) => {
          const payload = JSON.parse(raw) as { orders?: unknown[] };
          return Array.isArray(payload.orders) && payload.orders.length === 1;
        });
        const before = client.received.length;

        emitOrdersChange({ uid: 'user-2' });
        await waitFor(client.received, (raw, index) => {
          if (index < before) {
            return false;
          }
          const payload = JSON.parse(raw) as { orders?: unknown[] };
          return Array.isArray(payload.orders) && payload.orders.length === 1;
        });
      } finally {
        client.destroy();
      }
    });
  });
});
