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
import { paymentsController } from './paymentsController';

jest.mock('../services/paymentsService', () => ({
  createCheckoutSession: jest.fn(),
  CheckoutValidationError: class CheckoutValidationError extends Error {},
  MenuItemNotFoundError: class MenuItemNotFoundError extends Error {},
  MenuItemUnavailableError: class MenuItemUnavailableError extends Error {},
  PaymentProviderError: class PaymentProviderError extends Error {},
}));

const mockCreateCheckoutSession = jest.mocked(createCheckoutSession);

const SESSION_RESPONSE: CheckoutSessionResponse = {
  razorpayOrderId: 'order_RB58MiP5SPFYyM',
  keyId: 'rzp_test_XXXXXXXXXXXX',
  amountPaise: 2098,
  currency: 'INR',
  displayTotal: '₹20.98',
};

function buildApp(): Express {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as { uid?: string }).uid = 'user-1';
    next();
  });
  app.post('/api/v1/payments/order', paymentsController);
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
    expect(mockCreateCheckoutSession).toHaveBeenCalledWith('user-1', [
      { itemId: 'x', quantity: 2 },
    ]);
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
});
