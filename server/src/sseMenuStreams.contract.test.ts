import type { Express } from 'express';
import http from 'node:http';
import request from 'supertest';
import { createApp } from './app';
import { __resetInMemoryStoreForTests } from './services/menuService';
import { __resetInMemoryCategoriesForTests } from './services/menuCategoryService';

jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: mockVerifyIdToken }),
}));
jest.mock('./config/firebase', () => ({ ensureFirebaseAdminApp: jest.fn() }));

const mockVerifyIdToken = jest.fn();

const CHEF_EMAIL = 'chef@everest.engineering';
const CHEF_HEADER = { Authorization: 'Bearer chef-token' };

describe('/api/v1/menu/items/stream & /api/v1/menu/categories/stream contract', () => {
  const ORIGINAL_ENV = { ...process.env };
  let app: Express;
  let server: http.Server;

  beforeAll(() => {
    process.env.CHEF_EMAIL = CHEF_EMAIL;
    delete process.env.MENU_WRITE_TOKEN;
    process.env.MENU_WRITE_ALLOW_OPEN = 'on';
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
    process.env.MENU_STORE = 'inmemory';
    app = createApp();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  beforeEach(async () => {
    __resetInMemoryStoreForTests();
    __resetInMemoryCategoriesForTests();
    mockVerifyIdToken.mockReset().mockResolvedValue({
      uid: 'chef-1',
      email: CHEF_EMAIL,
    });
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
    req: http.ClientRequest;
    responses: Array<{ res: http.IncomingMessage; received: string[] }>;
    received: string[];
    destroy: () => void;
  }

  function openSse(
    path: string,
    headers?: Record<string, string>,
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
      resolve({ req, responses: [], received, destroy: () => req.destroy() });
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

  it('serves the menu items stream with event-stream headers', (done) => {
    const req = http.request(
      `http://127.0.0.1:${getPort()}/api/v1/menu/items/stream`,
      { method: 'GET', headers: CHEF_HEADER },
      (res) => {
        expect(res.statusCode).toBe(200);
        expect(res.headers['content-type']).toContain('text/event-stream');
        expect(res.headers['cache-control']).toContain('no-cache');
        res.destroy();
        done();
      },
    );
    req.on('error', (err) => {
      if ((err as NodeJS.ErrnoException).code !== 'ECONNRESET') {
        done(err);
      }
    });
    req.end();
  });

  it('pushes the current menu items list on connect', async () => {
    await request(app).post('/api/v1/menu/items').set(CHEF_HEADER).send({
      categoryId: 'lunch',
      name: 'Paneer',
      description: '',
      price: 80,
    });

    const client = await openSse('/api/v1/menu/items/stream', CHEF_HEADER);
    try {
      await waitFor(client.received, (raw) => {
        const payload = JSON.parse(raw) as { items?: unknown[] };
        return Array.isArray(payload.items) && payload.items.length === 1;
      });
      const payload = JSON.parse(client.received[0]!) as {
        items: Array<{ name: string }>;
      };
      expect(payload.items[0]!.name).toBe('Paneer');
    } finally {
      client.destroy();
    }
  });

  it('pushes an updated menu list when an item is created after connect', async () => {
    await request(app).post('/api/v1/menu/items').set(CHEF_HEADER).send({
      categoryId: 'lunch',
      name: 'Paneer',
      description: '',
      price: 80,
    });

    const client = await openSse('/api/v1/menu/items/stream', CHEF_HEADER);
    try {
      await waitFor(client.received, (raw) => {
        const payload = JSON.parse(raw) as { items?: unknown[] };
        return Array.isArray(payload.items) && payload.items.length === 1;
      });
      const before = client.received.length;

      await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send({ categoryId: 'lunch', name: 'Dal', description: '', price: 60 });

      await waitFor(client.received, (raw, index) => {
        if (index < before) {
          return false;
        }
        const payload = JSON.parse(raw) as { items?: unknown[] };
        return Array.isArray(payload.items) && payload.items.length === 2;
      });
    } finally {
      client.destroy();
    }
  });

  it('serves the categories stream with event-stream headers', (done) => {
    const req = http.request(
      `http://127.0.0.1:${getPort()}/api/v1/menu/categories/stream`,
      { method: 'GET', headers: CHEF_HEADER },
      (res) => {
        expect(res.statusCode).toBe(200);
        expect(res.headers['content-type']).toContain('text/event-stream');
        res.destroy();
        done();
      },
    );
    req.on('error', (err) => {
      if ((err as NodeJS.ErrnoException).code !== 'ECONNRESET') {
        done(err);
      }
    });
    req.end();
  });

  it('pushes the defaults + customs categories on connect', async () => {
    await request(app)
      .post('/api/v1/menu/categories')
      .set(CHEF_HEADER)
      .send({ label: 'Beverages' });

    const client = await openSse('/api/v1/menu/categories/stream', CHEF_HEADER);
    try {
      await waitFor(client.received, (raw) => {
        const payload = JSON.parse(raw) as {
          categories?: Array<{ label: string }>;
        };
        return (
          Array.isArray(payload.categories) &&
          payload.categories.length >= 6 &&
          payload.categories.some((category) => category.label === 'Beverages')
        );
      });
    } finally {
      client.destroy();
    }
  });

  it('pushes an updated category list when a category is created after connect', async () => {
    const client = await openSse('/api/v1/menu/categories/stream', CHEF_HEADER);
    try {
      await waitFor(client.received, (raw) => {
        const payload = JSON.parse(raw) as { categories?: unknown[] };
        return (
          Array.isArray(payload.categories) && payload.categories.length >= 6
        );
      });
      const before = client.received.length;

      await request(app)
        .post('/api/v1/menu/categories')
        .set(CHEF_HEADER)
        .send({ label: 'Shakes' });

      await waitFor(client.received, (raw, index) => {
        if (index < before) {
          return false;
        }
        const payload = JSON.parse(raw) as {
          categories?: Array<{ label: string }>;
        };
        return (
          Array.isArray(payload.categories) &&
          payload.categories.some((category) => category.label === 'Shakes')
        );
      });
    } finally {
      client.destroy();
    }
  });
});
