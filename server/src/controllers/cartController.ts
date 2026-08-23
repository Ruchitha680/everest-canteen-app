import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import {
  addItemToCart,
  CartValidationError,
  MenuItemNotFoundError,
  MenuItemUnavailableError,
} from '../services/cartService';
import { failure, ok } from '../utils/responses';

/**
 * POST /api/v1/cart/items — requireAuth has already verified the caller, so uid
 * is always present here. Typed service errors map onto status codes; anything
 * unexpected falls through to the global handler.
 */
export function cartController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid } = req as AuthenticatedRequest;
  const { itemId } = (req.body ?? {}) as { itemId?: unknown };

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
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
