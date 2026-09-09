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
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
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
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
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
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
    return;
  }

  // Optional filter: ?status=Done serves the completed history; the
  // default stays the ascending pending queue.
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
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
    return;
  }

  const { orderId } = req.params as { orderId?: string };
  if (!orderId) {
    failure(res, 400, 'VALIDATION', 'orderId is required');
    return;
  }

  markOrderDone(orderId, req.body)
    .then((result) => {
      if (result.kind === 'ok') {
        ok(res, { order: result.order });
        return;
      }
      if (result.kind === 'not-found') {
        failure(res, 404, 'NOT_FOUND', `Order ${orderId} not found`);
        return;
      }
      failure(res, 409, 'CONFLICT', `Order ${orderId} is already done`);
    })
    .catch((err: unknown) => {
      if (err instanceof OrderValidationError) {
        failure(res, 400, 'VALIDATION', err.message);
        return;
      }
      next(err);
    });
}

/**
 * Streams the authenticated user's own orders as Server-Sent Events. The
 * connecting user's uid comes from requireAuth; on connect it pushes their
 * current order list, then re-reads whenever a change affects that user.
 */
export function ordersStreamHandler(req: Request, res: Response): void {
  const { uid } = req as AuthenticatedRequest;
  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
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

/**
 * Streams the chef's pending kitchen queue as Server-Sent Events. Pushes the
 * current pending queue on connect, then re-reads on every order change
 * (created or completed). Requires chef authority via the route middleware.
 */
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
