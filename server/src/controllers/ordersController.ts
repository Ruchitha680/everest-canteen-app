import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import {
  OrderValidationError,
  confirmPaymentAndCreateOrder,
  listOrders,
} from '../services/orderService';
import { created, failure, ok } from '../utils/responses';

export function ordersCreateController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
    return;
  }

  confirmPaymentAndCreateOrder(uid, req.body)
    .then((result) => created(res, result))
    .catch((err: unknown) => {
      if (err instanceof OrderValidationError) {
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
