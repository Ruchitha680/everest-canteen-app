import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import {
  PaymentIntentMissingError,
  PaymentIntentRejectedError,
} from '../models/paymentIntentModel';
import {
  OrderValidationError,
  confirmPaymentAndCreateOrder,
  listCompletedOrders,
  listOrders,
  listPendingOrders,
  markOrderAccepted,
  markOrderDone,
} from '../services/orderService';
import { created, failure, ok } from '../utils/responses';
import { writeSseStream } from '../utils/sse';
import { onOrdersChange } from '../services/ordersEvents';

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

  listOrders(uid)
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

  const wantsDone = req.query.status === 'Done';
  const readQueue = wantsDone ? listCompletedOrders : listPendingOrders;
  readQueue()
    .then((result) => ok(res, result))
    .catch(next);
}

export function orderStatusUpdateController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  const { orderId } = req.params as { orderId?: string };
  if (!orderId) {
    failure(res, 400, 'VALIDATION', 'orderId is required');
    return;
  }

  const targetStatus = (req.body as { status?: unknown } | null | undefined)
    ?.status;

  const handler =
    targetStatus === 'Accepted'
      ? { run: markOrderAccepted, conflict: 'already accepted' }
      : { run: markOrderDone, conflict: 'already done' };

  handler
    .run(orderId, req.body)
    .then((result) => {
      if (result.kind === 'ok') {
        ok(res, { order: result.order });
        return;
      }
      if (result.kind === 'not-found') {
        failure(res, 404, 'NOT_FOUND', `Order ${orderId} not found`);
        return;
      }
      failure(res, 409, 'CONFLICT', `Order ${orderId} is ${handler.conflict}`);
    })
    .catch((err: unknown) => {
      if (err instanceof OrderValidationError) {
        failure(res, 400, 'VALIDATION', err.message);
        return;
      }
      next(err);
    });
}

export function ordersStreamHandler(req: Request, res: Response): void {
  const { uid } = req as AuthenticatedRequest;
  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }
  writeSseStream(req, res, (send) => {
    void listOrders(uid)
      .then(({ orders }) => send({ orders }))
      .catch(() => undefined);
    return onOrdersChange(({ uid: affectedUid }) => {
      if (affectedUid !== uid) {
        return;
      }
      void listOrders(uid)
        .then(({ orders }) => send({ orders }))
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
