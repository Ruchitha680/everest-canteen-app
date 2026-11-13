import express, { type Express } from 'express';
import request from 'supertest';

import { errorHandler } from '../middleware/errorHandler';
import type { OrderResponse } from '../types/order';
import {
  OrderValidationError,
  PaymentNotCapturedError,
  confirmPaymentAndCreateOrder,
  listCancelledOrders,
  listCompletedOrders,
  listOrders,
  listPendingOrders,
  updateOrderStatus,
} from '../services/orderService';
import {
  PaymentIntentMissingError,
  PaymentIntentRejectedError,
} from '../models/paymentIntentModel';
import { writeSseStream } from '../utils/sse';
import { emitOrdersChange } from '../services/ordersEvents';
import {
  kitchenListController,
  kitchenStreamHandler,
  orderStatusUpdateController,
  ordersCreateController,
  ordersListController,
  ordersStreamHandler,
} from './ordersController';

jest.mock('../services/orderService', () => ({
  confirmPaymentAndCreateOrder: jest.fn(),
  listOrders: jest.fn(),
  listPendingOrders: jest.fn(),
  listCancelledOrders: jest.fn(),
  listCompletedOrders: jest.fn(),
  updateOrderStatus: jest.fn(),
  OrderValidationError: class OrderValidationError extends Error {},
  PaymentNotCapturedError: class PaymentNotCapturedError extends Error {},
}));
jest.mock('../models/paymentIntentModel', () => ({
  PaymentIntentRejectedError: class PaymentIntentRejectedError extends Error {},
  PaymentIntentMissingError: class PaymentIntentMissingError extends Error {},
}));
jest.mock('../utils/sse', () => ({
  writeSseStream: jest.fn(),
}));

const mockConfirmPayment = jest.mocked(confirmPaymentAndCreateOrder);
const mockListOrders = jest.mocked(listOrders);
const mockListPendingOrders = jest.mocked(listPendingOrders);
const mockListCancelledOrders = jest.mocked(listCancelledOrders);
const mockListCompletedOrders = jest.mocked(listCompletedOrders);
const mockUpdateOrderStatus = jest.mocked(updateOrderStatus);
const mockWriteSseStream = jest.mocked(writeSseStream);

const ORDER_RESPONSE: OrderResponse = {
  order: {
    orderId: 'ORD-2633',
    uid: 'user-1',
    status: 'Confirmed',
    createdAt: '2026-08-24T03:00:00.000Z',
    items: [],
    amountPaise: 2000,
    currency: 'INR',
  },
};

function buildApp(withUid = true): Express {
  const app = express();
  app.use(express.json());
  if (withUid) {
    app.use((req, _res, next) => {
      (req as { uid?: string }).uid = 'user-1';
      next();
    });
  }
  app.post('/api/v1/orders', ordersCreateController);
  app.get('/api/v1/orders', ordersListController);
  app.get('/api/v1/kitchen/orders', kitchenListController);
  app.patch('/api/v1/orders/:orderId/status', orderStatusUpdateController);
  app.use(errorHandler);
  return app;
}

describe('ordersCreateController', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockConfirmPayment.mockReset();
  });

  it('maps PaymentIntentRejectedError to 409 CONFLICT', async () => {
    mockConfirmPayment.mockRejectedValue(new PaymentIntentRejectedError());

    const res = await request(app).post('/api/v1/orders').send({});

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('maps PaymentIntentMissingError to 400 VALIDATION', async () => {
    mockConfirmPayment.mockRejectedValue(new PaymentIntentMissingError());

    const res = await request(app).post('/api/v1/orders').send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('maps PaymentNotCapturedError to 409 PAYMENT_NOT_CAPTURED', async () => {
    mockConfirmPayment.mockRejectedValue(
      new PaymentNotCapturedError('Payment has not been captured yet'),
    );

    const res = await request(app).post('/api/v1/orders').send({});

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PAYMENT_NOT_CAPTURED');
  });

  it('rejects with 401 when no uid is present', async () => {
    const noUidApp = buildApp(false);

    const res = await request(noUidApp).post('/api/v1/orders').send({});

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(mockConfirmPayment).not.toHaveBeenCalled();
  });
});

describe('ordersController', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockConfirmPayment.mockReset();
    mockListOrders.mockReset();
    mockListPendingOrders.mockReset();
    mockUpdateOrderStatus.mockReset();
  });

  describe('status update (009)', () => {
    it('returns 200 with the completed order payload', async () => {
      mockUpdateOrderStatus.mockResolvedValue({
        kind: 'ok',
        order: ORDER_RESPONSE.order,
      });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-2633/status')
        .send({ status: 'Done' });

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ order: ORDER_RESPONSE.order });
      expect(mockUpdateOrderStatus).toHaveBeenCalledWith('ORD-2633', {
        status: 'Done',
      });
    });

    it('maps a service validation error to 400 VALIDATION', async () => {
      mockUpdateOrderStatus.mockRejectedValue(
        new OrderValidationError('body must be {"status":"Done"}'),
      );

      const res = await request(app)
        .patch('/api/v1/orders/ORD-2633/status')
        .send({ status: 'Shipped' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('maps the not-found outcome to 404 NOT_FOUND', async () => {
      mockUpdateOrderStatus.mockResolvedValue({ kind: 'not-found' });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-9999/status')
        .send({ status: 'Done' });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('maps the conflict outcome to 409 CONFLICT', async () => {
      mockUpdateOrderStatus.mockResolvedValue({ kind: 'conflict' });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-1234/status')
        .send({ status: 'Done' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('forwards {status:"Accepted"} to the status service', async () => {
      mockUpdateOrderStatus.mockResolvedValue({
        kind: 'ok',
        order: { ...ORDER_RESPONSE.order, status: 'Accepted' },
      });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-2633/status')
        .send({ status: 'Accepted' });

      expect(res.status).toBe(200);
      expect(res.body.order.status).toBe('Accepted');
      expect(mockUpdateOrderStatus).toHaveBeenCalledWith('ORD-2633', {
        status: 'Accepted',
      });
    });

    it('reports an accept conflict with a status-specific message', async () => {
      mockUpdateOrderStatus.mockResolvedValue({ kind: 'conflict' });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-1234/status')
        .send({ status: 'Accepted' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
      expect(res.body.error.message).toContain('not eligible for Accepted');
    });

    it('lets the service reject an unknown status with 400 VALIDATION', async () => {
      mockUpdateOrderStatus.mockRejectedValue(
        new OrderValidationError(
          'body must be {"status":"Accepted"} or {"status":"Done"}',
        ),
      );

      const res = await request(app)
        .patch('/api/v1/orders/ORD-2633/status')
        .send({ status: 'Shipped' });

      expect(res.status).toBe(400);
      expect(mockUpdateOrderStatus).toHaveBeenCalledWith('ORD-2633', {
        status: 'Shipped',
      });
    });

    it('rejects a missing orderId with 400 VALIDATION', async () => {
      const req = {
        uid: 'user-1',
        params: {},
        body: { status: 'Done' },
      } as unknown as express.Request;
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      } as unknown as express.Response;
      const next = jest.fn();

      orderStatusUpdateController(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(mockUpdateOrderStatus).not.toHaveBeenCalled();
    });

    it('lets unexpected failures reach the global handler as 500', async () => {
      mockUpdateOrderStatus.mockRejectedValue(new Error('firestore down'));

      const res = await request(app)
        .patch('/api/v1/orders/ORD-1/status')
        .send({ status: 'Done' });

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });

    it('rejects with 401 when no uid is present', async () => {
      const noUidApp = buildApp(false);

      const res = await request(noUidApp)
        .patch('/api/v1/orders/ORD-1/status')
        .send({ status: 'Done' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockUpdateOrderStatus).not.toHaveBeenCalled();
    });
  });

  describe('kitchen list (009)', () => {
    it('returns the pending queue envelope for the chef screen', async () => {
      mockListPendingOrders.mockResolvedValue({
        orders: [ORDER_RESPONSE.order],
      });

      const res = await request(app).get('/api/v1/kitchen/orders');

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ orders: [ORDER_RESPONSE.order] });
    });

    it('maps an unexpected failure to a 500 INTERNAL error body', async () => {
      mockListPendingOrders.mockRejectedValue(new Error('firestore down'));

      const res = await request(app).get('/api/v1/kitchen/orders');

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });

    it('returns the completed queue when ?status=Done', async () => {
      mockListCompletedOrders.mockResolvedValue({
        orders: [ORDER_RESPONSE.order],
      });

      const res = await request(app).get('/api/v1/kitchen/orders?status=Done');

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ orders: [ORDER_RESPONSE.order] });
      expect(mockListCompletedOrders).toHaveBeenCalledWith();
      expect(mockListPendingOrders).not.toHaveBeenCalled();
    });

    it('rejects with 401 when no uid is present', async () => {
      const noUidApp = buildApp(false);

      const res = await request(noUidApp).get('/api/v1/kitchen/orders');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns the cancelled queue when ?status=Cancelled', async () => {
      mockListCancelledOrders.mockResolvedValue({
        orders: [ORDER_RESPONSE.order],
      });

      const res = await request(app).get(
        '/api/v1/kitchen/orders?status=Cancelled',
      );

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ orders: [ORDER_RESPONSE.order] });
      expect(mockListCancelledOrders).toHaveBeenCalledWith();
      expect(mockListPendingOrders).not.toHaveBeenCalled();
    });

    it('falls back to the pending queue for an unknown status value', async () => {
      mockListPendingOrders.mockResolvedValue({ orders: [] });
      mockListCancelledOrders.mockClear();
      mockListCompletedOrders.mockClear();

      const res = await request(app).get('/api/v1/kitchen/orders?status=Bogus');

      expect(res.status).toBe(200);
      expect(mockListPendingOrders).toHaveBeenCalledWith();
      expect(mockListCancelledOrders).not.toHaveBeenCalled();
      expect(mockListCompletedOrders).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('returns 201 with the created order payload', async () => {
      mockConfirmPayment.mockResolvedValue(ORDER_RESPONSE);

      const res = await request(app).post('/api/v1/orders').send({ sig: 'x' });

      expect(res.status).toBe(201);
      expect(Object.keys(res.body)).toStrictEqual(['order']);
      expect(res.body.order.orderId).toBe('ORD-2633');
      expect(mockConfirmPayment).toHaveBeenCalledWith(
        'user-1',
        { sig: 'x' },
        undefined,
      );
    });

    it('maps validation failures (invalid signature) to 400 without writing', async () => {
      mockConfirmPayment.mockRejectedValue(
        new OrderValidationError('Invalid payment signature'),
      );

      const res = await request(app).post('/api/v1/orders').send({});

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('surfaces unexpected persistence failures as 500 INTERNAL', async () => {
      mockConfirmPayment.mockRejectedValue(new Error('firestore down'));

      const res = await request(app).post('/api/v1/orders').send({});

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('list', () => {
    it('returns 200 with the order list', async () => {
      mockListOrders.mockResolvedValue({ orders: [ORDER_RESPONSE.order] });

      const res = await request(app).get('/api/v1/orders');

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ orders: [ORDER_RESPONSE.order] });
      expect(mockListOrders).toHaveBeenCalledWith('user-1');
    });

    it('surfaces read failures as 500 INTERNAL via errorHandler', async () => {
      mockListOrders.mockRejectedValue(new Error('read failed'));

      const res = await request(app).get('/api/v1/orders');

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });

    it('rejects with 401 when no uid is present', async () => {
      const noUidApp = buildApp(false);

      const res = await request(noUidApp).get('/api/v1/orders');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockListOrders).not.toHaveBeenCalled();
    });
  });
});

describe('orders stream handlers', () => {
  let unsubscribe: () => void;

  afterEach(() => {
    unsubscribe?.();
  });

  function captureSubscribe(): (send: jest.Mock) => () => void {
    let captured: (send: jest.Mock) => () => void = () => () => undefined;
    mockWriteSseStream.mockImplementation((_req, _res, subscribe) => {
      captured = subscribe as (send: jest.Mock) => () => void;
      return () => undefined;
    });
    ordersStreamHandler(
      { uid: 'user-1' } as unknown as express.Request,
      {} as express.Response,
    );
    return captured;
  }

  beforeEach(() => {
    mockWriteSseStream.mockReset();
    mockListOrders.mockReset();
    mockListPendingOrders.mockReset();
  });

  it('rejects with 401 when no uid is present', () => {
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    } as unknown as express.Response;

    ordersStreamHandler({} as express.Request, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(mockWriteSseStream).not.toHaveBeenCalled();
  });

  it('pushes the initial orders and swallows reader failures', async () => {
    mockListOrders.mockResolvedValue({ orders: [ORDER_RESPONSE.order] });
    const send = jest.fn();
    const subscribe = captureSubscribe();

    unsubscribe = subscribe(send);
    await Promise.resolve();
    await Promise.resolve();

    expect(send).toHaveBeenCalledWith({ orders: [ORDER_RESPONSE.order] });

    mockListOrders.mockRejectedValue(new Error('db down'));
    emitOrdersChange({ uid: 'user-1' });
    await Promise.resolve();
    await Promise.resolve();

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('swallows a failed initial read without pushing', async () => {
    mockListOrders.mockRejectedValue(new Error('db down'));
    const send = jest.fn();
    const subscribe = captureSubscribe();

    unsubscribe = subscribe(send);
    await Promise.resolve();
    await Promise.resolve();

    expect(send).not.toHaveBeenCalled();
  });

  it('ignores order changes for other users', async () => {
    mockListOrders.mockResolvedValue({ orders: [ORDER_RESPONSE.order] });
    const send = jest.fn();
    const subscribe = captureSubscribe();

    unsubscribe = subscribe(send);
    await Promise.resolve();
    await Promise.resolve();
    const initialCalls = send.mock.calls.length;

    emitOrdersChange({ uid: 'user-9' });
    await Promise.resolve();
    await Promise.resolve();

    expect(send.mock.calls.length).toBe(initialCalls);
  });

  it('swallows failures when re-pushing after a same-user change', async () => {
    mockListOrders
      .mockResolvedValueOnce({ orders: [ORDER_RESPONSE.order] })
      .mockRejectedValueOnce(new Error('db down'));
    const send = jest.fn();
    const subscribe = captureSubscribe();

    unsubscribe = subscribe(send);
    await Promise.resolve();
    await Promise.resolve();

    emitOrdersChange({ uid: 'user-1' });
    await Promise.resolve();
    await Promise.resolve();

    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('kitchenStreamHandler', () => {
  let unsubscribe: () => void;

  afterEach(() => {
    unsubscribe?.();
  });

  function captureSubscribe(): (send: jest.Mock) => () => void {
    let captured: (send: jest.Mock) => () => void = () => () => undefined;
    mockWriteSseStream.mockImplementation((_req, _res, subscribe) => {
      captured = subscribe as (send: jest.Mock) => () => void;
      return () => undefined;
    });
    kitchenStreamHandler(
      { uid: 'user-1' } as unknown as express.Request,
      {} as express.Response,
    );
    return captured;
  }

  beforeEach(() => {
    mockWriteSseStream.mockReset();
    mockListPendingOrders.mockReset();
  });

  it('pushes the initial queue and swallows reader failures', async () => {
    mockListPendingOrders.mockResolvedValue({
      orders: [ORDER_RESPONSE.order],
    });
    const send = jest.fn();
    const subscribe = captureSubscribe();

    unsubscribe = subscribe(send);
    await Promise.resolve();
    await Promise.resolve();

    expect(send).toHaveBeenCalledWith({ orders: [ORDER_RESPONSE.order] });

    mockListPendingOrders.mockRejectedValue(new Error('db down'));
    emitOrdersChange({ uid: 'user-1' });
    await Promise.resolve();
    await Promise.resolve();

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('swallows failures when re-pushing after a change', async () => {
    mockListPendingOrders
      .mockResolvedValueOnce({ orders: [ORDER_RESPONSE.order] })
      .mockRejectedValueOnce(new Error('db down'));
    const send = jest.fn();
    const subscribe = captureSubscribe();

    unsubscribe = subscribe(send);
    await Promise.resolve();
    await Promise.resolve();

    emitOrdersChange({ uid: 'user-1' });
    await Promise.resolve();
    await Promise.resolve();

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('swallows a failed initial read without pushing', async () => {
    mockListPendingOrders.mockRejectedValue(new Error('db down'));
    const send = jest.fn();
    const subscribe = captureSubscribe();

    unsubscribe = subscribe(send);
    await Promise.resolve();
    await Promise.resolve();

    expect(send).not.toHaveBeenCalled();
  });
});
