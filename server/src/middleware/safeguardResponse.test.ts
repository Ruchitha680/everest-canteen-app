import express, { Router, type Express } from 'express';
import request from 'supertest';
import { safeguardResponse } from './safeguardResponse';

function buildApp(): Express {
  const app = express();
  app.use(express.json());

  const router = Router();
  router.post('/api/v1/auth/resend-verification', (_req, res) => {
    res.json({ tempPassword: 'keep-me' });
  });
  router.use(safeguardResponse);
  router.post('/api/v1/users/profile', (_req, res) => {
    res.json({
      user: {
        uid: 'u1',
        email: 'a@b.co',
        fullName: 'A',
        phoneNumber: '+911234567890',
        role: 'user',
        notificationTokens: [{ kind: 'web', token: 'push-token' }],
        fcmTokens: ['legacy-token'],
        notificationsEnabled: true,
        createdAt: '2026-01-01',
      },
    });
  });
  app.use(router);

  return app;
}

describe('safeguardResponse', () => {
  it('strips internal user-document fields from nested payloads', async () => {
    const app = buildApp();

    const res = await request(app)
      .post('/api/v1/users/profile')
      .send({ confirm: true });

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      uid: 'u1',
      email: 'a@b.co',
      fullName: 'A',
      phoneNumber: '+911234567890',
      role: 'user',
      createdAt: '2026-01-01',
    });
  });

  it('strips credential fields anywhere in the payload', async () => {
    const app = express();
    app.use(express.json());
    app.use(safeguardResponse);
    app.post('/api/v1/test', (_req, res) => {
      res.json({
        data: [
          { name: 'ok', secret: 'hidden', password: 'hidden' },
          { tokenTag: { tempPassword: 'hidden' } },
        ],
      });
    });

    const res = await request(app).post('/api/v1/test').send({});

    expect(res.body).toEqual({
      data: [{ name: 'ok' }, { tokenTag: {} }],
    });
  });

  it('leaves legitimate token responses intact', async () => {
    const app = express();
    app.use(express.json());
    app.use(safeguardResponse);
    app.post('/api/v1/test', (_req, res) => {
      res.json({ token: 'registration-session-token' });
    });

    const res = await request(app).post('/api/v1/test').send({});

    expect(res.body).toEqual({ token: 'registration-session-token' });
  });

  it('does not protect responses sent on the resend-verification route', async () => {
    const app = buildApp();

    const res = await request(app)
      .post('/api/v1/auth/resend-verification')
      .send({ email: 'a@b.co' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ tempPassword: 'keep-me' });
  });

  it('only guards each response once even when applied twice', async () => {
    const app = express();
    app.use(express.json());
    app.use(safeguardResponse);
    app.use(safeguardResponse);
    app.post('/api/v1/test', (_req, res) => {
      res.json({ tempPassword: 'gone', user: { notificationsEnabled: true } });
    });

    const res = await request(app).post('/api/v1/test').send({});

    expect(res.body).toEqual({ user: {} });
  });

  it('does not loop forever on repeated references to the same object', async () => {
    const shared: Record<string, unknown> = { secret: 'hidden' };
    const app = express();
    app.use(express.json());
    app.use(safeguardResponse);
    app.post('/api/v1/test', (_req, res) => {
      res.json({ first: shared, second: shared });
    });

    const res = await request(app).post('/api/v1/test').send({});

    expect(res.body).toEqual({ first: {}, second: {} });
  });
});
