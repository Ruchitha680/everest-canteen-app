import type { Express } from 'express';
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
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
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
});
