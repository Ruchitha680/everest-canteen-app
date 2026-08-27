import express, { type Express } from 'express';
import request from 'supertest';

import { errorHandler } from '../middleware/errorHandler';
import type { OrderResponse } from '../types/order';
import {
  OrderValidationError,
  confirmPaymentAndCreateOrder,
  listOrders,
  listPendingOrders,
  markOrderDone,
} from '../services/orderService';
import {
  kitchenListController,
  orderStatusUpdateController,
  ordersCreateController,
  ordersListController,
} from './ordersController';

jest.mock('../services/orderService', () => ({
  confirmPaymentAndCreateOrder: jest.fn(),
  listOrders: jest.fn(),
  listPendingOrders: jest.fn(),
  markOrderDone: jest.fn(),
  OrderValidationError: class OrderValidationError extends Error {},
}));

const mockConfirmPayment = jest.mocked(confirmPaymentAndCreateOrder);
const mockListOrders = jest.mocked(listOrders);
const mockListPendingOrders = jest.mocked(listPendingOrders);
const mockMarkOrderDone = jest.mocked(markOrderDone);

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

function buildApp(): Express {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as { uid?: string }).uid = 'user-1';
    next();
  });
  app.post('/api/v1/orders', ordersCreateController);
  app.get('/api/v1/orders', ordersListController);
  app.get('/api/v1/kitchen/orders', kitchenListController);
  app.patch('/api/v1/orders/:orderId/status', orderStatusUpdateController);
  app.use(errorHandler);
  return app;
}

describe('ordersController', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockConfirmPayment.mockReset();
    mockListOrders.mockReset();
    mockListPendingOrders.mockReset();
    mockMarkOrderDone.mockReset();
  });

  describe('status update (009)', () => {
    it('returns 200 with the completed order payload', async () => {
      mockMarkOrderDone.mockResolvedValue({
        kind: 'ok',
        order: ORDER_RESPONSE.order,
      });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-2633/status')
        .send({ status: 'Done' });

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ order: ORDER_RESPONSE.order });
      expect(mockMarkOrderDone).toHaveBeenCalledWith('ORD-2633', {
        status: 'Done',
      });
    });

    it('maps a service validation error to 400 VALIDATION', async () => {
      mockMarkOrderDone.mockRejectedValue(
        new OrderValidationError('body must be {"status":"Done"}'),
      );

      const res = await request(app)
        .patch('/api/v1/orders/ORD-2633/status')
        .send({ status: 'Shipped' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('maps the not-found outcome to 404 NOT_FOUND', async () => {
      mockMarkOrderDone.mockResolvedValue({ kind: 'not-found' });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-9999/status')
        .send({ status: 'Done' });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('maps the conflict outcome to 409 CONFLICT', async () => {
      mockMarkOrderDone.mockResolvedValue({ kind: 'conflict' });

      const res = await request(app)
        .patch('/api/v1/orders/ORD-1234/status')
        .send({ status: 'Done' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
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
  });
});
