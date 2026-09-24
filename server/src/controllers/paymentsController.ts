import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import {
  CheckoutValidationError,
  MenuItemNotFoundError,
  MenuItemUnavailableError,
  PaymentProviderError,
  createCheckoutSession,
} from '../services/paymentsService';
import {
  OrderValidationError,
  resolvePaymentStatus,
} from '../services/orderService';
import { failure, ok } from '../utils/responses';
import { logger } from '../utils/logger';

export function paymentsController(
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
        logger.error(`[Payment] Provider error: ${err.message}`);
        failure(res, 500, 'INTERNAL', err.message);
        return;
      }
      logger.error('[Payment] Unexpected error:', err);
      next(err);
    });
}

/**
 * Resolves a checkout that ended without a client-side success signal
 * (`unconfirmed` / dropped UPI redirect). Asks Razorpay for the payment state
 * so the app can show "Payment successful" and surface the Confirmed order
 * without waiting on the webhook.
 */
export function paymentsResolveController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid, email } = req as AuthenticatedRequest;
  const { razorpayOrderId, fcmToken } = (req.body ?? {}) as {
    razorpayOrderId?: unknown;
    fcmToken?: unknown;
  };

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  resolvePaymentStatus(
    typeof razorpayOrderId === 'string' ? razorpayOrderId : '',
    uid,
    {
      email,
      fcmToken: typeof fcmToken === 'string' ? fcmToken : undefined,
    },
  )
    .then((result) => ok(res, result))
    .catch((err: unknown) => {
      if (err instanceof OrderValidationError) {
        failure(res, 400, 'VALIDATION', err.message);
        return;
      }
      logger.error('[Payment] Resolve error:', err);
      next(err);
    });
}
