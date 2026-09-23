import request from 'supertest';
import { createHmac } from 'node:crypto';
import { createApp } from './app';

process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
process.env.RAZORPAY_WEBHOOK_SECRET = 'webhook_secret_test';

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

  describe('POST /api/v1/webhooks/razorpay', () => {
    it('accepts a correctly signed JSON delivery (raw body captured before parsing)', async () => {
      const rawBody = JSON.stringify({ event: 'subscription.activated' });
      const sig = createHmac('sha256', 'webhook_secret_test')
        .update(rawBody)
        .digest('hex');
      const res = await request(app)
        .post('/api/v1/webhooks/razorpay')
        .set('x-razorpay-signature', `sha256=${sig}`)
        .send({ event: 'subscription.activated' });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ received: true });
    });

    it('rejects a wrongly signed JSON delivery with 403', async () => {
      const res = await request(app)
        .post('/api/v1/webhooks/razorpay')
        .set('x-razorpay-signature', 'sha256=deadbeef')
        .send({ event: 'subscription.activated' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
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
