import type { Express } from 'express';
import request from 'supertest';
import { createApp } from './app';
import type { CheckoutSessionResponse } from './types/payments';
import type { OrderResponse, OrdersListResponse } from './types/order';
import {
  CheckoutValidationError,
  MenuItemNotFoundError,
  MenuItemUnavailableError,
  PaymentProviderError,
  createCheckoutSession,
} from './services/paymentsService';
import {
  OrderValidationError,
  cancelOrder,
  confirmPaymentAndCreateOrder,
  listCompletedOrders,
  listOrders,
  listPendingOrders,
  updateOrderStatus,
} from './services/orderService';

jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: mockVerifyIdToken }),
}));
jest.mock('./config/firebase', () => ({ ensureFirebaseAdminApp: jest.fn() }));
jest.mock('./services/paymentsService', () => ({
  createCheckoutSession: jest.fn(),
  CheckoutValidationError: class CheckoutValidationError extends Error {},
  MenuItemNotFoundError: class MenuItemNotFoundError extends Error {},
  MenuItemUnavailableError: class MenuItemUnavailableError extends Error {},
  PaymentProviderError: class PaymentProviderError extends Error {},
}));
jest.mock('./services/orderService', () => ({
  cancelOrder: jest.fn(),
  confirmPaymentAndCreateOrder: jest.fn(),
  listCompletedOrders: jest.fn(),
  listOrders: jest.fn(),
  listPendingOrders: jest.fn(),
  updateOrderStatus: jest.fn(),
  OrderValidationError: class OrderValidationError extends Error {},
  PaymentNotCapturedError: class PaymentNotCapturedError extends Error {},
}));

const mockVerifyIdToken = jest.fn();

const mockCreateCheckoutSession = jest.mocked(createCheckoutSession);
const mockConfirmPayment = jest.mocked(confirmPaymentAndCreateOrder);
const mockListOrders = jest.mocked(listOrders);
const mockListPendingOrders = jest.mocked(listPendingOrders);
const mockListCompletedOrders = jest.mocked(listCompletedOrders);
const mockUpdateOrderStatus = jest.mocked(updateOrderStatus);
const mockCancelOrder = jest.mocked(cancelOrder);

const AUTH_HEADER = { Authorization: 'Bearer good-token' };

const SESSION_RESPONSE: CheckoutSessionResponse = {
  razorpayOrderId: 'order_RB58MiP5SPFYyM',
  keyId: 'rzp_test_XXXXXXXXXXXX',
  amountPaise: 2098,
  currency: 'INR',
  displayTotal: '₹20.98',
};

const ORDER_RESPONSE: OrderResponse = {
  order: {
    orderId: 'ORD-2633',
    uid: 'user-1',
    status: 'Confirmed',
    createdAt: '2026-08-24T03:00:00.000Z',
    items: [
      {
        itemId: 'egg-veggie-plate',
        name: 'Egg & Veggie Plate',
        unitPriceRupees: 20,
        quantity: 1,
        lineAmountPaise: 2000,
      },
    ],
    amountPaise: 2000,
    currency: 'INR',
  },
};

describe('payments & orders contract', () => {
  const ORIGINAL_ENV = { ...process.env };
  let app: Express;

  beforeAll(() => {
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
    process.env.CHEF_EMAIL = 'chef@everest.engineering';
    app = createApp();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  beforeEach(() => {
    mockCreateCheckoutSession.mockReset();
    mockConfirmPayment.mockReset();
    mockListOrders.mockReset();
    mockListPendingOrders.mockReset();
    mockListCompletedOrders.mockReset();
    mockUpdateOrderStatus.mockReset();
    mockCancelOrder.mockReset();
    mockVerifyIdToken.mockReset().mockResolvedValue({ uid: 'user-1' });
  });

  describe('POST /api/v1/payments/order', () => {
    it('returns 401 UNAUTHORIZED without a bearer token', async () => {
      const res = await request(app)
        .post('/api/v1/payments/order')
        .send({ items: [{ itemId: 'x', quantity: 1 }] });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockVerifyIdToken).not.toHaveBeenCalled();
    });

    it('returns the checkout session on success', async () => {
      mockCreateCheckoutSession.mockResolvedValue(SESSION_RESPONSE);

      const res = await request(app)
        .post('/api/v1/payments/order')
        .set(AUTH_HEADER)
        .send({ items: [{ itemId: 'egg-veggie-plate', quantity: 2 }] });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/json/);
      expect(res.body).toStrictEqual(SESSION_RESPONSE);
    });

    it('passes the authenticated uid and raw items to the service', async () => {
      mockCreateCheckoutSession.mockResolvedValue(SESSION_RESPONSE);
      const items = [{ itemId: 'egg-veggie-plate', quantity: 2 }];

      await request(app)
        .post('/api/v1/payments/order')
        .set(AUTH_HEADER)
        .send({ items });

      expect(mockCreateCheckoutSession).toHaveBeenCalledWith(
        'user-1',
        items,
        undefined,
        '',
      );
    });

    it('passes the authenticated email to the service', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'user-1',
        email: 'customer@example.com',
      });
      mockCreateCheckoutSession.mockResolvedValue(SESSION_RESPONSE);
      const items = [{ itemId: 'egg-veggie-plate', quantity: 2 }];

      await request(app)
        .post('/api/v1/payments/order')
        .set(AUTH_HEADER)
        .send({ items });

      expect(mockCreateCheckoutSession).toHaveBeenCalledWith(
        'user-1',
        items,
        undefined,
        'customer@example.com',
      );
    });

    it('passes an order-level cooking request to the service', async () => {
      mockCreateCheckoutSession.mockResolvedValue(SESSION_RESPONSE);
      const items = [{ itemId: 'egg-veggie-plate', quantity: 2 }];

      await request(app)
        .post('/api/v1/payments/order')
        .set(AUTH_HEADER)
        .send({ items, cookingRequest: 'less spicy' });

      expect(mockCreateCheckoutSession).toHaveBeenCalledWith(
        'user-1',
        items,
        'less spicy',
        '',
      );
    });

    it('maps domain errors to their contract statuses', async () => {
      mockCreateCheckoutSession.mockRejectedValue(
        new CheckoutValidationError('bad body'),
      );
      const invalid = await request(app)
        .post('/api/v1/payments/order')
        .set(AUTH_HEADER)
        .send({});

      mockCreateCheckoutSession.mockRejectedValue(
        new MenuItemNotFoundError('gone'),
      );
      const missing = await request(app)
        .post('/api/v1/payments/order')
        .set(AUTH_HEADER)
        .send({ items: [] });

      mockCreateCheckoutSession.mockRejectedValue(
        new MenuItemUnavailableError('sold out'),
      );
      const conflict = await request(app)
        .post('/api/v1/payments/order')
        .set(AUTH_HEADER)
        .send({ items: [] });

      mockCreateCheckoutSession.mockRejectedValue(
        new PaymentProviderError('provider down'),
      );
      const provider = await request(app)
        .post('/api/v1/payments/order')
        .set(AUTH_HEADER)
        .send({ items: [] });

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

      const res = await request(app)
        .post('/api/v1/payments/order')
        .set(AUTH_HEADER)
        .send({ items: [] });

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('POST /api/v1/orders', () => {
    const confirmation = {
      razorpayOrderId: 'order_RB58MiP5SPFYyM',
      razorpayPaymentId: 'pay_29QQoUBi66xm2f',
      razorpaySignature: '9ef4ff',
    };

    it('returns 201 with the created order on success', async () => {
      mockConfirmPayment.mockResolvedValue(ORDER_RESPONSE);

      const res = await request(app)
        .post('/api/v1/orders')
        .set(AUTH_HEADER)
        .send(confirmation);

      expect(res.status).toBe(201);
      expect(Object.keys(res.body)).toStrictEqual(['order']);
      expect(res.body).toStrictEqual(ORDER_RESPONSE);
    });

    it('returns 400 VALIDATION for an invalid signature and creates nothing', async () => {
      mockConfirmPayment.mockRejectedValue(
        new OrderValidationError('Invalid payment signature'),
      );

      const res = await request(app)
        .post('/api/v1/orders')
        .set(AUTH_HEADER)
        .send(confirmation);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
      expect(res.body.error.message).toContain('signature');
    });

    it('returns 401 UNAUTHORIZED without a bearer token', async () => {
      const res = await request(app).post('/api/v1/orders').send(confirmation);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('surfaces persistence failures as 500 INTERNAL', async () => {
      mockConfirmPayment.mockRejectedValue(new Error('firestore down'));

      const res = await request(app)
        .post('/api/v1/orders')
        .set(AUTH_HEADER)
        .send(confirmation);

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('GET /api/v1/orders', () => {
    it('returns the newest-first order list for the signed-in user', async () => {
      mockListOrders.mockResolvedValue({
        orders: [ORDER_RESPONSE.order],
      } satisfies OrdersListResponse);

      const res = await request(app).get('/api/v1/orders').set(AUTH_HEADER);

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ orders: [ORDER_RESPONSE.order] });
      expect(mockListOrders).toHaveBeenCalledWith('user-1');
    });

    it('passes the view query through to the service', async () => {
      mockListOrders.mockResolvedValue({ orders: [] });

      const res = await request(app)
        .get('/api/v1/orders?view=ongoing&page=2&limit=10')
        .set(AUTH_HEADER);

      expect(res.status).toBe(200);
      expect(mockListOrders).toHaveBeenCalledWith('user-1', {
        view: 'ongoing',
        page: 2,
        limit: 10,
      });
    });

    it('returns the counts the service computed for a view', async () => {
      mockListOrders.mockResolvedValue({
        orders: [],
        counts: { ongoing: 2, delivered: 5 },
      });

      const res = await request(app)
        .get('/api/v1/orders?view=delivered')
        .set(AUTH_HEADER);

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({
        orders: [],
        counts: { ongoing: 2, delivered: 5 },
      });
    });

    it('returns an empty list when history is empty', async () => {
      mockListOrders.mockResolvedValue({ orders: [] });

      const res = await request(app).get('/api/v1/orders').set(AUTH_HEADER);

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ orders: [] });
    });

    it('returns 401 UNAUTHORIZED without a bearer token', async () => {
      const res = await request(app).get('/api/v1/orders');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('GET /api/v1/kitchen/orders (009 chef queue)', () => {
    const CHEF_TOKEN = { Authorization: 'Bearer chef-token' };

    it('returns the ascending pending queue for the allow-listed chef', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'chef-1',
        email: 'chef@everest.engineering',
      });
      mockListPendingOrders.mockResolvedValue({
        orders: [ORDER_RESPONSE.order],
      } satisfies OrdersListResponse);

      const res = await request(app)
        .get('/api/v1/kitchen/orders')
        .set(CHEF_TOKEN);

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ orders: [ORDER_RESPONSE.order] });
    });

    it('serves the completed history for ?status=Done', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'chef-1',
        email: 'chef@everest.engineering',
      });
      const doneOrder = { ...ORDER_RESPONSE.order, status: 'Done' } as const;
      mockListCompletedOrders.mockResolvedValue({
        orders: [doneOrder],
      } satisfies OrdersListResponse);

      const res = await request(app)
        .get('/api/v1/kitchen/orders?status=Done')
        .set(CHEF_TOKEN);

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ orders: [doneOrder] });
      expect(mockListCompletedOrders).toHaveBeenCalledTimes(1);
      expect(mockListPendingOrders).not.toHaveBeenCalled();
    });

    it('returns 401 UNAUTHORIZED without a bearer token', async () => {
      const res = await request(app).get('/api/v1/kitchen/orders');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockListPendingOrders).not.toHaveBeenCalled();
    });

    it('returns 403 FORBIDDEN for an authenticated non-chef user', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'user-1',
        email: 'student@everest.engineering',
      });

      const res = await request(app)
        .get('/api/v1/kitchen/orders')
        .set(AUTH_HEADER);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(mockListPendingOrders).not.toHaveBeenCalled();
    });

    it('returns 500 INTERNAL when reading the queue fails unexpectedly', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'chef-1',
        email: 'chef@everest.engineering',
      });
      mockListPendingOrders.mockRejectedValue(new Error('firestore down'));

      const res = await request(app)
        .get('/api/v1/kitchen/orders')
        .set(CHEF_TOKEN);

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('PATCH /api/v1/orders/:orderId/status (009 mark as delivered)', () => {
    const CHEF_TOKEN = { Authorization: 'Bearer chef-token' };
    const DONE_BODY = { status: 'Done' };

    it('completes exactly one order and returns it for the chef', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'chef-1',
        email: 'chef@everest.engineering',
      });
      mockUpdateOrderStatus.mockResolvedValue({
        kind: 'ok',
        order: { ...ORDER_RESPONSE.order, status: 'Done' },
      });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-2633/status')
        .set(CHEF_TOKEN)
        .send(DONE_BODY);

      expect(res.status).toBe(200);
      expect(res.body.order.status).toBe('Done');
      expect(mockUpdateOrderStatus).toHaveBeenCalledWith('ORD-2633', DONE_BODY);
    });

    it('accepts an order and returns it for the chef', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'chef-1',
        email: 'chef@everest.engineering',
      });
      mockUpdateOrderStatus.mockResolvedValue({
        kind: 'ok',
        order: { ...ORDER_RESPONSE.order, status: 'Accepted' },
      });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-2633/status')
        .set(CHEF_TOKEN)
        .send({ status: 'Accepted' });

      expect(res.status).toBe(200);
      expect(res.body.order.status).toBe('Accepted');
      expect(mockUpdateOrderStatus).toHaveBeenCalledWith('ORD-2633', {
        status: 'Accepted',
      });
    });

    it('returns 400 VALIDATION for a malformed body', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'chef-1',
        email: 'chef@everest.engineering',
      });
      mockUpdateOrderStatus.mockRejectedValue(
        new OrderValidationError('body must be {"status":"Done"}'),
      );

      const res = await request(app)
        .patch('/api/v1/orders/ORD-2633/status')
        .set(CHEF_TOKEN)
        .send({ status: 'Cancelled' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('returns 404 NOT_FOUND for an unknown order id', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'chef-1',
        email: 'chef@everest.engineering',
      });
      mockUpdateOrderStatus.mockResolvedValue({ kind: 'not-found' });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-9999/status')
        .set(CHEF_TOKEN)
        .send(DONE_BODY);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 409 CONFLICT when the order is already Done', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'chef-1',
        email: 'chef@everest.engineering',
      });
      mockUpdateOrderStatus.mockResolvedValue({ kind: 'conflict' });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-2633/status')
        .set(CHEF_TOKEN)
        .send(DONE_BODY);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('returns 401 UNAUTHORIZED without a bearer token', async () => {
      const res = await request(app)
        .patch('/api/v1/orders/ORD-2633/status')
        .send(DONE_BODY);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockUpdateOrderStatus).not.toHaveBeenCalled();
    });

    it('returns 403 FORBIDDEN for an authenticated non-chef user', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'user-1',
        email: 'student@everest.engineering',
      });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-2633/status')
        .set(AUTH_HEADER)
        .send(DONE_BODY);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(mockUpdateOrderStatus).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/v1/orders/:orderId/cancel (016 refund cancellation)', () => {
    const CHEF_TOKEN = { Authorization: 'Bearer chef-token' };
    const CANCELLED = {
      ...ORDER_RESPONSE.order,
      status: 'Cancelled' as const,
      razorpayPaymentId: 'pay_29QQoUBi66xm2f',
      cancelledBy: 'user' as const,
      refundStatus: 'pending' as const,
    };

    beforeEach(() => {
      process.env.REFUND_FEATURE = 'on';
    });

    afterEach(() => {
      process.env.REFUND_FEATURE = '';
    });

    it('lets the order owner cancel and returns the cancelled order', async () => {
      mockCancelOrder.mockResolvedValue({ kind: 'ok', order: CANCELLED });

      const res = await request(app)
        .post('/api/v1/orders/ORD-2633/cancel')
        .set(AUTH_HEADER);

      expect(res.status).toBe(200);
      expect(res.body.order.status).toBe('Cancelled');
      expect(mockCancelOrder).toHaveBeenCalledWith(
        'ORD-2633',
        'user-1',
        false,
        undefined,
      );
    });

    it('lets an allow-listed chef cancel and flags the chef actor', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'chef-1',
        email: 'chef@everest.engineering',
      });
      mockCancelOrder.mockResolvedValue({
        kind: 'ok',
        order: { ...CANCELLED, cancelledBy: 'chef' },
      });

      const res = await request(app)
        .post('/api/v1/orders/ORD-2633/cancel')
        .set(CHEF_TOKEN)
        .send({ cancellationReason: 'out_of_stock' });

      expect(res.status).toBe(200);
      expect(mockCancelOrder).toHaveBeenCalledWith(
        'ORD-2633',
        'chef-1',
        true,
        'out_of_stock',
      );
    });

    it('rejects a chef cancel without a valid reason', async () => {
      mockVerifyIdToken.mockResolvedValue({
        uid: 'chef-1',
        email: 'chef@everest.engineering',
      });

      const res = await request(app)
        .post('/api/v1/orders/ORD-2633/cancel')
        .set(CHEF_TOKEN)
        .send({ cancellationReason: 'not_a_reason' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
      expect(mockCancelOrder).not.toHaveBeenCalled();
    });

    it('returns 401 UNAUTHORIZED without a bearer token', async () => {
      const res = await request(app).post('/api/v1/orders/ORD-2633/cancel');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockCancelOrder).not.toHaveBeenCalled();
    });

    it('returns 404 NOT_FOUND for an unknown order id', async () => {
      mockCancelOrder.mockResolvedValue({ kind: 'not-found' });

      const res = await request(app)
        .post('/api/v1/orders/ORD-9999/cancel')
        .set(AUTH_HEADER);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 403 FORBIDDEN when the caller does not own the order', async () => {
      mockCancelOrder.mockResolvedValue({ kind: 'forbidden' });

      const res = await request(app)
        .post('/api/v1/orders/ORD-2633/cancel')
        .set(AUTH_HEADER);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('returns 409 CONFLICT once the order is no longer cancellable', async () => {
      mockCancelOrder.mockResolvedValue({ kind: 'conflict' });

      const res = await request(app)
        .post('/api/v1/orders/ORD-2633/cancel')
        .set(AUTH_HEADER);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('returns 422 UNPROCESSABLE when the order has no payment to refund', async () => {
      mockCancelOrder.mockResolvedValue({ kind: 'unrefundable' });

      const res = await request(app)
        .post('/api/v1/orders/ORD-2633/cancel')
        .set(AUTH_HEADER);

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('UNPROCESSABLE');
    });

    it('surfaces unexpected failures as 500 INTERNAL via errorHandler', async () => {
      mockCancelOrder.mockRejectedValue(new Error('firestore down'));

      const res = await request(app)
        .post('/api/v1/orders/ORD-2633/cancel')
        .set(AUTH_HEADER);

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });

    it('returns 403 FORBIDDEN when the refund feature flag is off', async () => {
      process.env.REFUND_FEATURE = 'off';

      const res = await request(app)
        .post('/api/v1/orders/ORD-2633/cancel')
        .set(AUTH_HEADER);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(mockCancelOrder).not.toHaveBeenCalled();
    });

    it('still answers 401 before the flag when no token is supplied', async () => {
      process.env.REFUND_FEATURE = 'off';

      const res = await request(app).post('/api/v1/orders/ORD-2633/cancel');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockCancelOrder).not.toHaveBeenCalled();
    });
  });
});
