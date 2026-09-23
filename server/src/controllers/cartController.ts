import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import {
  addItemToCart,
  CartValidationError,
  getCartForUser,
  MenuItemNotFoundError,
  MenuItemUnavailableError,
  setCart,
} from '../services/cartService';
import { failure, ok } from '../utils/responses';

export function cartGetController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  getCartForUser(uid)
    .then((result) => ok(res, result))
    .catch(next);
}

export function cartController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid } = req as AuthenticatedRequest;
  const { itemId } = (req.body ?? {}) as { itemId?: unknown };

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  addItemToCart(uid, itemId)
    .then((result) => ok(res, result))
    .catch((err: unknown) => {
      if (err instanceof CartValidationError) {
        failure(res, 400, 'VALIDATION', err.message);
        return;
      }
      if (err instanceof MenuItemNotFoundError) {
        failure(res, 404, 'NOT_FOUND', err.message);
        return;
      }
      if (err instanceof MenuItemUnavailableError) {
        failure(res, 409, 'CONFLICT', err.message);
        return;
      }
      next(err);
    });
}

export function cartReplaceController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid } = req as AuthenticatedRequest;
  const { items } = (req.body ?? {}) as { items?: unknown };

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  setCart(uid, items)
    .then((result) => ok(res, result))
    .catch((err: unknown) => {
      if (err instanceof CartValidationError) {
        failure(res, 400, 'VALIDATION', err.message);
        return;
      }
      if (err instanceof MenuItemNotFoundError) {
        failure(res, 404, 'NOT_FOUND', err.message);
        return;
      }
      if (err instanceof MenuItemUnavailableError) {
        failure(res, 409, 'CONFLICT', err.message);
        return;
      }
      next(err);
    });
}
