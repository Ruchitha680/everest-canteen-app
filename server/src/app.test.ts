import request from 'supertest';
import { createApp } from './app';

process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';

describe('HTTP contract', () => {
  const app = createApp();

  describe('GET /api/status', () => {
    it('returns 200 JSON matching the status contract', async () => {
      const res = await request(app).get('/api/status');

      expect(res.status).toBe(200);
      expect(res.type).toBe('application/json');
      expect(res.body).toMatchObject({
        status: 'ok',
        service: 'e-canteen-api',
      });
      expect(typeof res.body.timestamp).toBe('string');
      expect(Number.isFinite(res.body.uptimeSeconds)).toBe(true);
    });
  });

  describe('POST /api/v1/cart/items', () => {
    it('answers 401 UNAUTHORIZED when no Bearer token is supplied', async () => {
      const res = await request(app)
        .post('/api/v1/cart/items')
        .send({ itemId: 'snacks-samosa' });

      expect(res.status).toBe(401);
      expect(res.type).toBe('application/json');
      expect(res.body).toEqual({
        error: { code: 'UNAUTHORIZED', message: expect.any(String) },
      });
    });

    it('answers 401 for non-Bearer authorization schemes', async () => {
      const res = await request(app)
        .post('/api/v1/cart/items')
        .set('Authorization', 'Basic dXNlcjpwYXNz')
        .send({});

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('unknown routes', () => {
    it('returns a 404 NOT_FOUND envelope as JSON', async () => {
      const res = await request(app).get('/does-not-exist');

      expect(res.status).toBe(404);
      expect(res.type).toBe('application/json');
      expect(res.body).toEqual({
        error: { code: 'NOT_FOUND', message: 'Route not found' },
      });
    });
  });
});
