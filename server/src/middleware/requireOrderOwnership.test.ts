import express, { type Express } from 'express';
import request from 'supertest';

import {
  requireOrderOwnership,
  resetOrderOwnershipCache,
} from './requireOrderOwnership';
import { findOrderByOrderId } from '../models/orderModel';

jest.mock('../models/orderModel', () => ({
  findOrderByOrderId: jest.fn(),
}));

const mockFindOrder = jest.mocked(findOrderByOrderId);

interface UpstreamIdentity {
  uid?: string;
}

const OWN_ORDER = {
  orderId: 'ORD-1',
  uid: 'user-1',
  status: 'Confirmed' as const,
  createdAt: '2026-08-24T04:00:00.000Z',
  items: [],
  amountPaise: 2000,
  currency: 'INR' as const,
};

function buildApp(upstream: UpstreamIdentity = { uid: 'user-1' }): Express {
  const app = express();
  app.use((req, _res, next) => {
    (req as typeof req & UpstreamIdentity).uid = upstream.uid;
    next();
  });
  app.patch(
    '/api/v1/orders/:orderId/cancel',
    requireOrderOwnership,
    (req, res) => {
      res.status(200).json({ uid: (req as { uid?: string }).uid });
    },
  );
  return app;
}

describe('requireOrderOwnership', () => {
  beforeEach(() => {
    mockFindOrder.mockReset();
    resetOrderOwnershipCache();
  });

  it('returns 401 when no authenticated uid is present', async () => {
    const res = await request(buildApp({})).patch(
      '/api/v1/orders/ORD-1/cancel',
    );

    expect(res.status).toBe(401);
    expect(mockFindOrder).not.toHaveBeenCalled();
  });

  it('passes the request through when the caller owns the order', async () => {
    mockFindOrder.mockResolvedValue({ id: 'doc-1', data: OWN_ORDER });

    const res = await request(buildApp()).patch('/api/v1/orders/ORD-1/cancel');

    expect(res.status).toBe(200);
    expect(mockFindOrder).toHaveBeenCalledWith('ORD-1');
  });

  it('returns 403 when the order belongs to a different user', async () => {
    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: { ...OWN_ORDER, uid: 'user-2' },
    });

    const res = await request(buildApp()).patch('/api/v1/orders/ORD-1/cancel');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('returns 404 when the order does not exist', async () => {
    mockFindOrder.mockResolvedValue(null);

    const res = await request(buildApp()).patch('/api/v1/orders/ORD-9/cancel');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400 when orderId is missing from the route', async () => {
    const app = express();
    app.use((req, _res, next) => {
      (req as { uid?: string }).uid = 'user-1';
      next();
    });
    app.patch('/api/v1/orders/cancel', requireOrderOwnership, (_req, res) => {
      res.status(200).json({ ok: true });
    });

    const res = await request(app).patch('/api/v1/orders/cancel');

    expect(res.status).toBe(400);
    expect(mockFindOrder).not.toHaveBeenCalled();
  });

  it('forwards a lookup failure to the error handler', async () => {
    const app = express();
    app.use((req, _res, next) => {
      (req as { uid?: string }).uid = 'user-1';
      next();
    });
    app.patch(
      '/api/v1/orders/:orderId/cancel',
      requireOrderOwnership,
      (_req, res) => {
        res.status(200).json({ ok: true });
      },
    );
    app.use(
      (
        err: Error,
        _req: express.Request,
        res: express.Response,
        _next: express.NextFunction,
      ) => {
        res
          .status(500)
          .json({ error: { code: 'INTERNAL', message: err.message } });
      },
    );
    mockFindOrder.mockRejectedValue(new Error('firestore down'));

    const res = await request(app).patch('/api/v1/orders/ORD-1/cancel');

    expect(res.status).toBe(500);
  });

  it('caches an owned order so a retry does not re-read Firestore', async () => {
    mockFindOrder.mockResolvedValue({ id: 'doc-1', data: OWN_ORDER });

    await request(buildApp()).patch('/api/v1/orders/ORD-1/cancel');
    const callsAfterFirst = mockFindOrder.mock.calls.length;
    const res = await request(buildApp()).patch('/api/v1/orders/ORD-1/cancel');

    expect(res.status).toBe(200);
    expect(mockFindOrder).toHaveBeenCalledTimes(callsAfterFirst);
  });

  it("does not serve another user's order from the cache", async () => {
    mockFindOrder.mockResolvedValue({ id: 'doc-1', data: OWN_ORDER });
    await request(buildApp()).patch('/api/v1/orders/ORD-1/cancel');

    const res = await request(buildApp({ uid: 'user-2' })).patch(
      '/api/v1/orders/ORD-1/cancel',
    );

    expect(res.status).toBe(403);
  });
});
