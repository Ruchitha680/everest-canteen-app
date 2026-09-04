import type { Express } from 'express';
import http from 'node:http';
import request from 'supertest';
import { createApp } from './app';
import { __resetInMemoryStoreForTests } from './services/menuService';
import { __resetCanteenStatusForTests } from './services/canteenStatusService';

/**
 * Contract tests for /api/v1/canteen/status. Runs in the in-memory store
 * mode (no Firebase env in tests); state is reset between scenarios.
 */
describe('/api/v1/canteen/status contract', () => {
  const ORIGINAL_ENV = { ...process.env };
  let app: Express;

  beforeAll(() => {
    delete process.env.MENU_WRITE_TOKEN;
    // Demo-mode opt-out so unauthenticated mutation scenarios keep working.
    process.env.MENU_WRITE_ALLOW_OPEN = 'on';
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
    // Pin the in-memory store (already the documented mode for this suite) so
    // firebase/cloud env vars set by the CI runner can't redirect it to
    // Firestore and break these scenarios.
    process.env.MENU_STORE = 'inmemory';
    app = createApp();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  beforeEach(() => {
    __resetInMemoryStoreForTests();
    __resetCanteenStatusForTests();
  });

  it('defaults to open', async () => {
    const res = await request(app).get('/api/v1/canteen/status');

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ status: 'open' });
  });

  it('persists a pause and resume across reads', async () => {
    const paused = await request(app)
      .put('/api/v1/canteen/status')
      .send({ status: 'paused' });
    expect(paused.status).toBe(200);
    expect(paused.body).toStrictEqual({ status: 'paused' });

    expect(
      (await request(app).get('/api/v1/canteen/status')).body,
    ).toStrictEqual({ status: 'paused' });

    await request(app).put('/api/v1/canteen/status').send({ status: 'open' });
    expect(
      (await request(app).get('/api/v1/canteen/status')).body,
    ).toStrictEqual({ status: 'open' });
  });

  it.each([
    [{ status: 'closed' }, 'status must be either "open" or "paused"'],
    [{}, 'status must be either "open" or "paused"'],
    [{ status: 7 }, 'status must be either "open" or "paused"'],
  ])(
    'rejects invalid payload %j with 400 VALIDATION',
    async (body, message) => {
      const res = await request(app)
        .put('/api/v1/canteen/status')
        .send(body as object);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
      expect(res.body.error.message).toContain(message);
    },
  );

  describe('write-token gate', () => {
    let tokenedApp: Express;

    beforeAll(() => {
      process.env.MENU_WRITE_TOKEN = 'secret-token';
      tokenedApp = createApp();
    });

    afterAll(() => {
      delete process.env.MENU_WRITE_TOKEN;
    });

    it('rejects unauthenticated writes but keeps reads public', async () => {
      const denied = await request(tokenedApp)
        .put('/api/v1/canteen/status')
        .send({ status: 'paused' });
      expect(denied.status).toBe(401);
      expect(denied.body.error.code).toBe('UNAUTHORIZED');

      const allowed = await request(tokenedApp)
        .put('/api/v1/canteen/status')
        .set('x-menu-write-token', 'secret-token')
        .send({ status: 'paused' });
      expect(allowed.status).toBe(200);
      expect(allowed.body).toStrictEqual({ status: 'paused' });
    });
  });

  describe('fail-closed default (PR review)', () => {
    let closedApp: Express;

    beforeAll(() => {
      delete process.env.MENU_WRITE_TOKEN;
      delete process.env.MENU_WRITE_ALLOW_OPEN;
      closedApp = createApp();
    });

    afterAll(() => {
      // Restore the demo opt-out for any later scenarios in this suite.
      process.env.MENU_WRITE_ALLOW_OPEN = 'on';
    });

    it('rejects mutations with 401 when no token is configured', async () => {
      const denied = await request(closedApp)
        .put('/api/v1/canteen/status')
        .send({ status: 'paused' });

      expect(denied.status).toBe(401);
      expect(denied.body.error.code).toBe('UNAUTHORIZED');
    });

    it('still serves reads while closed', async () => {
      const res = await request(closedApp).get('/api/v1/canteen/status');

      expect(res.status).toBe(200);
    });

    it('opens up again with the MENU_WRITE_ALLOW_OPEN=on opt-out', async () => {
      process.env.MENU_WRITE_ALLOW_OPEN = 'on';
      const openApp = createApp();

      const allowed = await request(openApp)
        .put('/api/v1/canteen/status')
        .send({ status: 'paused' });

      expect(allowed.status).toBe(200);
      expect(allowed.body).toStrictEqual({ status: 'paused' });
      delete process.env.MENU_WRITE_ALLOW_OPEN;
    });
  });

  describe('SSE stream /api/v1/canteen/status/stream', () => {
    let server: http.Server;

    beforeEach((done) => {
      server = app.listen(0, done);
    });

    afterEach((done) => {
      // Destroy all connections so open SSE streams don't block close.
      server.closeAllConnections();
      server.close(done);
    });

    function getPort(): number {
      return (server.address() as import('net').AddressInfo).port;
    }

    it('returns 200 with event-stream headers', (done) => {
      const req = http.request(
        `http://127.0.0.1:${getPort()}/api/v1/canteen/status/stream`,
        { method: 'GET' },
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

    it('streams status changes when PUT is called', (done) => {
      const received: string[] = [];
      let buffer = '';
      const port = getPort();

      const req = http.request(
        `http://127.0.0.1:${port}/api/v1/canteen/status/stream`,
        { method: 'GET' },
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
      req.on('error', () => {
        // Destroyed connections surface as 'aborted' on the response in
        // newer Node (not ECONNRESET on the request); assertions happen in
        // the PUT completion path below.
      });
      req.end();

      // Wait for the SSE connection to establish, then PUT.
      setTimeout(() => {
        const putReq = http.request(
          `http://127.0.0.1:${port}/api/v1/canteen/status`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength('{"status":"paused"}'),
            },
          },
          (res) => {
            res.resume();
            // Give the SSE write time to arrive, then assert and close.
            setTimeout(() => {
              req.destroy();
              expect(received.length).toBeGreaterThanOrEqual(1);
              expect(received.some((e) => e.includes('"paused"'))).toBe(true);
              done();
            }, 300);
          },
        );
        putReq.write('{"status":"paused"}');
        putReq.end();
      }, 50);
    });
  });
});
