import express from 'express';
import request from 'supertest';
import { createRouter } from './index';

describe('route safeguard rails (profile endpoints)', () => {
  const app = express();
  app.use(express.json());
  app.use(createRouter());

  it.each(['get', 'post', 'patch', 'delete'] as const)(
    '%s /api/v1/users/profile is unreachable without a Bearer token',
    async (method) => {
      const req = request(app)[method]('/api/v1/users/profile') as request.Test;
      const res = await req.send({});

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        error: { code: 'UNAUTHORIZED', message: expect.any(String) },
      });
    },
  );

  it.each([
    { method: 'post', path: '/api/v1/menu/items' },
    { method: 'patch', path: '/api/v1/menu/items/x' },
    { method: 'delete', path: '/api/v1/menu/items/x' },
    { method: 'post', path: '/api/v1/menu/seed' },
    { method: 'post', path: '/api/v1/menu/categories' },
    { method: 'delete', path: '/api/v1/menu/categories/x' },
  ] as const)(
    '$method $path is unreachable without a Bearer token',
    async ({ method, path }) => {
      const req = request(app)[method](path) as request.Test;
      const res = await req.send({});

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        error: { code: 'UNAUTHORIZED', message: expect.any(String) },
      });
    },
  );

  it('still permits the pre-auth password-reset hook (no 401 firewall)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/password-reset-invalidate')
      .send({ email: 'not-an-email' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });
});
