import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import {
  PaymentIntentMissingError,
  PaymentIntentRejectedError,
} from '../models/paymentIntentModel';
import {
  OrderValidationError,
  PaymentNotCapturedError,
  cancelOrder,
  confirmPaymentAndCreateOrder,
  listCancelledOrders,
  listCompletedOrders,
  listOrders,
  listPendingOrders,
  updateOrderStatus,
  type OrderListOptions,
} from '../services/orderService';
import { isChefIdentity } from '../middleware/requireChef';
import { created, failure, ok } from '../utils/responses';
import { writeSseStream } from '../utils/sse';
import { onOrdersChange } from '../services/ordersEvents';
import { isChefCancellationReason } from '../types/order';

export function ordersCreateController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid, email } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  confirmPaymentAndCreateOrder(uid, req.body, email)
    .then((result) => created(res, result))
    .catch((err: unknown) => {
      if (err instanceof OrderValidationError) {
        failure(res, 400, 'VALIDATION', err.message);
        return;
      }
      if (err instanceof PaymentNotCapturedError) {
        failure(res, 409, 'PAYMENT_NOT_CAPTURED', err.message);
        return;
      }
      if (err instanceof PaymentIntentRejectedError) {
        failure(res, 409, 'CONFLICT', err.message);
        return;
      }
      if (err instanceof PaymentIntentMissingError) {
        failure(res, 400, 'VALIDATION', err.message);
        return;
      }
      next(err);
    });
}

function readPositiveInt(value: unknown): number | undefined {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return undefined;
  }
  const parsed = Number.parseInt(value, 10);
  return parsed > 0 ? parsed : undefined;
}

function readOrderListOptions(req: Request): OrderListOptions | undefined {
  const query = req.query ?? {};
  const rawView = query.view;
  const view =
    rawView === 'ongoing' || rawView === 'delivered' ? rawView : undefined;
  const page = readPositiveInt(query.page);
  const limit = readPositiveInt(query.limit);
  if (view === undefined && page === undefined && limit === undefined) {
    return undefined;
  }
  return { view, page, limit };
}

function fetchOrderList(
  uid: string,
  options?: OrderListOptions,
): ReturnType<typeof listOrders> {
  return options === undefined ? listOrders(uid) : listOrders(uid, options);
}

export function ordersListController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  fetchOrderList(uid, readOrderListOptions(req))
    .then((result) => ok(res, result))
    .catch(next);
}

export function kitchenListController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  const requestedStatus = req.query.status;
  const readQueue =
    requestedStatus === 'Done'
      ? listCompletedOrders
      : requestedStatus === 'Cancelled'
        ? listCancelledOrders
        : listPendingOrders;
  readQueue()
    .then((result) => ok(res, result))
    .catch(next);
}

function requireOrderId(
  req: Request,
  res: Response,
): { uid: string; orderId: string } | null {
  const { uid } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return null;
  }

  const { orderId } = req.params as { orderId?: string };
  if (!orderId) {
    failure(res, 400, 'VALIDATION', 'orderId is required');
    return null;
  }

  return { uid, orderId };
}

export function orderStatusUpdateController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const context = requireOrderId(req, res);
  if (context === null) {
    return;
  }
  const { orderId } = context;

  updateOrderStatus(orderId, req.body)
    .then((result) => {
      if (result.kind === 'ok') {
        ok(res, { order: result.order });
        return;
      }
      if (result.kind === 'not-found') {
        failure(res, 404, 'NOT_FOUND', `Order ${orderId} not found`);
        return;
      }
      failure(
        res,
        409,
        'CONFLICT',
        `Order ${orderId} is not eligible for ${String(req.body?.status ?? 'this status')}`,
      );
    })
    .catch((err: unknown) => {
      if (err instanceof OrderValidationError) {
        failure(res, 400, 'VALIDATION', err.message);
        return;
      }
      next(err);
    });
}

export function orderCancelController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const context = requireOrderId(req, res);
  if (context === null) {
    return;
  }
  const { uid, orderId } = context;
  const isChef = isChefIdentity(req);
  const cancellationReason = req.body?.cancellationReason;

  if (isChef && !isChefCancellationReason(cancellationReason)) {
    failure(res, 400, 'VALIDATION', 'A valid cancellation reason is required');
    return;
  }

  cancelOrder(
    orderId,
    uid,
    isChef,
    isChef && isChefCancellationReason(cancellationReason)
      ? cancellationReason
      : undefined,
  )
    .then((result) => {
      if (result.kind === 'ok') {
        ok(res, { order: result.order });
        return;
      }
      if (result.kind === 'not-found') {
        failure(res, 404, 'NOT_FOUND', `Order ${orderId} not found`);
        return;
      }
      if (result.kind === 'forbidden') {
        failure(res, 403, 'FORBIDDEN', 'You cannot cancel this order');
        return;
      }
      if (result.kind === 'unrefundable') {
        failure(
          res,
          422,
          'UNPROCESSABLE',
          `Order ${orderId} cannot be refunded because it has no payment record`,
        );
        return;
      }
      failure(
        res,
        409,
        'CONFLICT',
        `Order ${orderId} can no longer be cancelled`,
      );
    })
    .catch(next);
}

export function ordersStreamHandler(req: Request, res: Response): void {
  const { uid } = req as AuthenticatedRequest;
  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }
  const options = readOrderListOptions(req);
  writeSseStream(req, res, (send) => {
    void fetchOrderList(uid, options)
      .then((result) => send(result))
      .catch(() => undefined);
    return onOrdersChange(({ uid: affectedUid }) => {
      if (affectedUid !== uid) {
        return;
      }
      void fetchOrderList(uid, options)
        .then((result) => send(result))
        .catch(() => undefined);
    });
  });
}

export function kitchenStreamHandler(req: Request, res: Response): void {
  writeSseStream(req, res, (send) => {
    void listPendingOrders()
      .then(({ orders }) => send({ orders }))
      .catch(() => undefined);
    return onOrdersChange(() => {
      void listPendingOrders()
        .then(({ orders }) => send({ orders }))
        .catch(() => undefined);
    });
  });
}
