import express, { type Express } from 'express';
import request from 'supertest';

import { errorHandler } from '../middleware/errorHandler';
import type { CheckoutSessionResponse } from '../types/payments';
import {
  CheckoutValidationError,
  MenuItemNotFoundError,
  MenuItemUnavailableError,
  PaymentProviderError,
  createCheckoutSession,
} from '../services/paymentsService';
import {
  OrderValidationError,
  resolvePaymentStatus,
} from '../services/orderService';
import {
  paymentsController,
  paymentsResolveController,
} from './paymentsController';

jest.mock('../services/paymentsService', () => ({
  createCheckoutSession: jest.fn(),
  CheckoutValidationError: class CheckoutValidationError extends Error {},
  MenuItemNotFoundError: class MenuItemNotFoundError extends Error {},
  MenuItemUnavailableError: class MenuItemUnavailableError extends Error {},
  PaymentProviderError: class PaymentProviderError extends Error {},
}));
jest.mock('../services/orderService', () => ({
  resolvePaymentStatus: jest.fn(),
  OrderValidationError: class OrderValidationError extends Error {},
}));

const mockCreateCheckoutSession = jest.mocked(createCheckoutSession);
const mockResolvePaymentStatus = jest.mocked(resolvePaymentStatus);

const SESSION_RESPONSE: CheckoutSessionResponse = {
  razorpayOrderId: 'order_RB58MiP5SPFYyM',
  keyId: 'rzp_test_XXXXXXXXXXXX',
  amountPaise: 2098,
  currency: 'INR',
  displayTotal: '₹20.98',
};

function buildApp(withUid = true, email?: string): Express {
  const app = express();
  app.use(express.json());
  if (withUid) {
    app.use((req, _res, next) => {
      (req as { uid?: string; email?: string }).uid = 'user-1';
      (req as { uid?: string; email?: string }).email = email;
      next();
    });
  }
  app.post('/api/v1/payments/order', paymentsController);
  app.post('/api/v1/payments/resolve', paymentsResolveController);
  app.use(errorHandler);
  return app;
}

describe('paymentsController', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockCreateCheckoutSession.mockReset();
  });

  it('returns the checkout session on success', async () => {
    mockCreateCheckoutSession.mockResolvedValue(SESSION_RESPONSE);

    const res = await request(app)
      .post('/api/v1/payments/order')
      .send({ items: [{ itemId: 'x', quantity: 2 }] });

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual(SESSION_RESPONSE);
    expect(mockCreateCheckoutSession).toHaveBeenCalledWith(
      'user-1',
      [{ itemId: 'x', quantity: 2 }],
      undefined,
      undefined,
    );
  });

  it('forwards the authenticated email to the checkout session', async () => {
    app = buildApp(true, 'customer@example.com');
    mockCreateCheckoutSession.mockResolvedValue(SESSION_RESPONSE);

    const res = await request(app)
      .post('/api/v1/payments/order')
      .send({ items: [{ itemId: 'x', quantity: 2 }] });

    expect(res.status).toBe(200);
    expect(mockCreateCheckoutSession).toHaveBeenCalledWith(
      'user-1',
      [{ itemId: 'x', quantity: 2 }],
      undefined,
      'customer@example.com',
    );
  });

  it('forwards an order-level cooking request from the body', async () => {
    mockCreateCheckoutSession.mockResolvedValue(SESSION_RESPONSE);

    const res = await request(app)
      .post('/api/v1/payments/order')
      .send({
        items: [{ itemId: 'x', quantity: 2 }],
        cookingRequest: 'less spicy',
      });

    expect(res.status).toBe(200);
    expect(mockCreateCheckoutSession).toHaveBeenCalledWith(
      'user-1',
      [{ itemId: 'x', quantity: 2 }],
      'less spicy',
      undefined,
    );
  });

  it('maps domain errors to their contract statuses', async () => {
    mockCreateCheckoutSession.mockRejectedValue(
      new CheckoutValidationError('bad'),
    );
    const invalid = await request(app).post('/api/v1/payments/order').send({});

    mockCreateCheckoutSession.mockRejectedValue(
      new MenuItemNotFoundError('gone'),
    );
    const missing = await request(app).post('/api/v1/payments/order').send({});

    mockCreateCheckoutSession.mockRejectedValue(
      new MenuItemUnavailableError('sold out'),
    );
    const conflict = await request(app).post('/api/v1/payments/order').send({});

    mockCreateCheckoutSession.mockRejectedValue(
      new PaymentProviderError('down'),
    );
    const provider = await request(app).post('/api/v1/payments/order').send({});

    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('CONFLICT');
    expect(provider.status).toBe(500);
    expect(provider.body.error.code).toBe('INTERNAL');
  });

  it('surfaces unexpected failures as 500 INTERNAL via errorHandler', async () => {
    mockCreateCheckoutSession.mockRejectedValue(new Error('boom'));

    const res = await request(app).post('/api/v1/payments/order').send({});

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
  });

  it('rejects with 401 when no uid is present', async () => {
    const noUidApp = buildApp(false);

    const res = await request(noUidApp)
      .post('/api/v1/payments/order')
      .send({ items: [] });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(mockCreateCheckoutSession).not.toHaveBeenCalled();
  });
});

describe('paymentsResolveController', () => {
  let app: Express;
  const resolved = {
    paid: true as const,
    orderId: 'ORD-1',
  };

  beforeEach(() => {
    app = buildApp();
    mockResolvePaymentStatus.mockReset();
  });

  it('returns the resolved payment status on success', async () => {
    mockResolvePaymentStatus.mockResolvedValue(resolved);

    const res = await request(app)
      .post('/api/v1/payments/resolve')
      .send({ razorpayOrderId: 'order_abc', fcmToken: 'tok-1' });

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual(resolved);
    expect(mockResolvePaymentStatus).toHaveBeenCalledWith(
      'order_abc',
      'user-1',
      {
        email: undefined,
        fcmToken: 'tok-1',
      },
    );
  });

  it('maps validation failures to a 400 envelope', async () => {
    mockResolvePaymentStatus.mockRejectedValue(
      new OrderValidationError('Invalid payment signature'),
    );

    const res = await request(app)
      .post('/api/v1/payments/resolve')
      .send({ razorpayOrderId: 'order_abc' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('rejects with 401 when no uid is present', async () => {
    const noUidApp = buildApp(false);

    const res = await request(noUidApp)
      .post('/api/v1/payments/resolve')
      .send({ razorpayOrderId: 'order_abc' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(mockResolvePaymentStatus).not.toHaveBeenCalled();
  });

  it('surfaces unexpected failures as 500 INTERNAL via errorHandler', async () => {
    mockResolvePaymentStatus.mockRejectedValue(new Error('boom'));

    const res = await request(app)
      .post('/api/v1/payments/resolve')
      .send({ razorpayOrderId: 'order_abc' });

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
  });
});
