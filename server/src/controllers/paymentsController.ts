import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import {
  CheckoutValidationError,
  MenuItemNotFoundError,
  MenuItemUnavailableError,
  PaymentProviderError,
  createCheckoutSession,
} from '../services/paymentsService';
import { failure, ok } from '../utils/responses';

export function paymentsController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid } = req as AuthenticatedRequest;
  const { items } = (req.body ?? {}) as { items?: unknown };

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
    return;
  }

  createCheckoutSession(uid, items)
    .then((session) => ok(res, session))
    .catch((err: unknown) => {
      if (err instanceof CheckoutValidationError) {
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
      if (err instanceof PaymentProviderError) {
        console.error(`[Payment] Provider error: ${err.message}`);
        failure(res, 500, 'INTERNAL', err.message);
        return;
      }
      console.error('[Payment] Unexpected error:', err);
      next(err);
    });
}
