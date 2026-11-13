import express, { type Express } from 'express';
import request from 'supertest';

import { requireRefundFeature } from './requireRefundFeature';

function buildApp(uid?: string): Express {
  const app = express();
  app.use((req, _res, next) => {
    (req as { uid?: string }).uid = uid ?? 'user-1';
    next();
  });
  app.patch(
    '/api/v1/orders/:orderId/cancel',
    requireRefundFeature,
    (_req, res) => {
      res.status(200).json({ ok: true });
    },
  );
  return app;
}

function buildAnonymousApp(): Express {
  const app = express();
  app.patch(
    '/api/v1/orders/:orderId/cancel',
    requireRefundFeature,
    (_req, res) => {
      res.status(200).json({ ok: true });
    },
  );
  return app;
}

describe('requireRefundFeature', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    delete process.env.REFUND_FEATURE;
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('returns 401 when no authenticated uid is present', async () => {
    process.env.REFUND_FEATURE = 'on';

    const res = await request(buildAnonymousApp()).patch(
      '/api/v1/orders/ORD-1/cancel',
    );

    expect(res.status).toBe(401);
  });

  it.each(['on', 'true', '1', 'yes', 'ON'])(
    'allows the request when REFUND_FEATURE=%s',
    async (value) => {
      process.env.REFUND_FEATURE = value;

      const res = await request(buildApp()).patch(
        '/api/v1/orders/ORD-1/cancel',
      );

      expect(res.status).toBe(200);
    },
  );

  it.each(['off', 'false', '0', 'no', ''])(
    'returns 403 when REFUND_FEATURE=%s',
    async (value) => {
      process.env.REFUND_FEATURE = value;

      const res = await request(buildApp()).patch(
        '/api/v1/orders/ORD-1/cancel',
      );

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    },
  );

  it('returns 403 when REFUND_FEATURE is unset', async () => {
    const res = await request(buildApp()).patch('/api/v1/orders/ORD-1/cancel');

    expect(res.status).toBe(403);
  });
});
