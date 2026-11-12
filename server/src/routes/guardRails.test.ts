import express from 'express';
import request from 'supertest';
import { notFoundHandler } from '../middleware/errorHandler';
import { createRouter } from './index';

function buildApp(): express.Express {
  const app = express();
  app.use(express.json());
  app.use(createRouter());
  app.use(notFoundHandler);
  return app;
}

const AUTH_GUARDED_ROUTES = [
  ['get', '/api/v1/users/profile'],
  ['post', '/api/v1/users/profile'],
  ['patch', '/api/v1/users/profile'],
  ['delete', '/api/v1/users/profile'],
  ['post', '/api/v1/cart/items'],
  ['get', '/api/v1/cart'],
  ['put', '/api/v1/cart'],
  ['post', '/api/v1/payments/order'],
  ['post', '/api/v1/payments/resolve'],
  ['post', '/api/v1/orders'],
  ['get', '/api/v1/orders'],
  ['get', '/api/v1/menu/items/stream'],
  ['get', '/api/v1/menu/categories/stream'],
  ['get', '/api/v1/canteen/status/stream'],
  ['get', '/api/v1/orders/stream'],
  ['get', '/api/v1/kitchen/orders'],
  ['get', '/api/v1/kitchen/orders/stream'],
  ['patch', '/api/v1/orders/ORD-1/status'],
  ['get', '/api/v1/tickets'],
  ['post', '/api/v1/tickets'],
  ['get', '/api/v1/tickets/TKT-1'],
  ['patch', '/api/v1/tickets/TKT-1'],
  ['delete', '/api/v1/tickets/TKT-1'],
  ['post', '/api/v1/tickets/TKT-1/resolve'],
  ['post', '/api/v1/users/resolve-names'],
  ['patch', '/api/v1/users/notification-preference'],
  ['post', '/api/v1/users/fcm-token'],
  ['delete', '/api/v1/users/fcm-token'],
  ['post', '/api/v1/sessions/check'],
  ['post', '/api/v1/sessions/invalidate'],
  ['post', '/api/v1/sessions/logout'],
  ['get', '/api/v1/sessions/status'],
  ['post', '/api/v1/sessions/heartbeat'],
  ['post', '/api/v1/sessions/fcm-token'],
  ['post', '/api/v1/auth/password'],
  ['post', '/api/v1/menu/items'],
  ['patch', '/api/v1/menu/items/leak-item'],
  ['delete', '/api/v1/menu/items/leak-item'],
  ['post', '/api/v1/menu/seed'],
  ['post', '/api/v1/menu/categories'],
  ['delete', '/api/v1/menu/categories/leak-cat'],
  ['put', '/api/v1/canteen/status'],
] as const;

describe('route safeguard rails', () => {
  const app = buildApp();

  it.each(AUTH_GUARDED_ROUTES)(
    '%s %s is unreachable without a Bearer token',
    async (method, path) => {
      const req = request(app)[method](path) as request.Test;
      const res = await req.send({});

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        error: { code: 'UNAUTHORIZED', message: expect.any(String) },
      });
    },
  );

  describe('public routes stay reachable without a Bearer token', () => {
    it('GET /api/v1/menu/items responds 200 or 304', async () => {
      const res = await request(app).get('/api/v1/menu/items');

      expect([200, 304]).toContain(res.status);
    });

    it.each([
      ['get', '/api/v1/auth/registration-status'],
      ['get', '/api/v1/users/exists'],
      ['post', '/api/v1/auth/registration-session'],
      ['post', '/api/v1/auth/login'],
    ] as const)(
      '%s %s rejects a missing email with 400, not 401',
      async (method, path) => {
        const req = request(app)[method](path) as request.Test;
        const res = await req.send({});

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('INVALID_EMAIL');
      },
    );

    it('no longer exposes an unauthenticated force-logout hook', async () => {
      const res = await request(app)
        .post('/api/v1/auth/password-reset-invalidate')
        .send({ email: 'victim@everest.engineering' });

      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        error: { code: 'NOT_FOUND', message: expect.any(String) },
      });
    });

    it.each([
      ['get', '/api/v1/menu/items'],
      ['get', '/api/v1/menu/categories'],
      ['get', '/api/v1/canteen/status'],
      ['post', '/api/v1/webhooks/razorpay'],
    ] as const)(
      '%s %s is never blocked by the auth firewall',
      async (method, path) => {
        const req = request(app)[method](path) as request.Test;
        const res = await req.send({});

        expect(res.status).not.toBe(401);
      },
    );
  });
});
