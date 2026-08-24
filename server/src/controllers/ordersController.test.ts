import express, { type Express } from 'express';
import request from 'supertest';

import { errorHandler } from '../middleware/errorHandler';
import type { OrderResponse } from '../types/order';
import {
  OrderValidationError,
  confirmPaymentAndCreateOrder,
  listOrders,
} from '../services/orderService';
import {
  ordersCreateController,
  ordersListController,
} from './ordersController';

jest.mock('../services/orderService', () => ({
  confirmPaymentAndCreateOrder: jest.fn(),
  listOrders: jest.fn(),
  OrderValidationError: class OrderValidationError extends Error {},
}));

const mockConfirmPayment = jest.mocked(confirmPaymentAndCreateOrder);
const mockListOrders = jest.mocked(listOrders);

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
  app.use(errorHandler);
  return app;
}

describe('ordersController', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockConfirmPayment.mockReset();
    mockListOrders.mockReset();
  });

  describe('create', () => {
    it('returns 201 with the created order payload', async () => {
      mockConfirmPayment.mockResolvedValue(ORDER_RESPONSE);

      const res = await request(app).post('/api/v1/orders').send({ sig: 'x' });

      expect(res.status).toBe(201);
      expect(Object.keys(res.body)).toStrictEqual(['order']);
      expect(res.body.order.orderId).toBe('ORD-2633');
      expect(mockConfirmPayment).toHaveBeenCalledWith('user-1', { sig: 'x' });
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
