import type { NextFunction, Request, Response } from 'express';
import { findOrderByOrderId } from '../models/orderModel';
import type { AuthenticatedRequest } from '../types/http';
import type { OrderDocument } from '../types/order';
import { failure } from '../utils/responses';
import { logger } from '../utils/logger';

export interface OwnedOrderRequest extends AuthenticatedRequest {
  order?: OrderDocument;
}

const MAX_OWNERSHIP_CACHE = 500;

const ownedOrderCache = new Map<string, OrderDocument>();
const orderMissCache = new Set<string>();

function cacheKey(uid: string, orderId: string): string {
  return `${uid}:${orderId}`;
}

function rememberOwnedOrder(uid: string, order: OrderDocument): void {
  const key = cacheKey(uid, order.orderId);
  ownedOrderCache.delete(key);
  ownedOrderCache.set(key, order);
  while (ownedOrderCache.size > MAX_OWNERSHIP_CACHE) {
    const oldest = ownedOrderCache.keys().next();
    if (oldest.done) {
      break;
    }
    ownedOrderCache.delete(oldest.value);
  }
}

function rememberMiss(uid: string, orderId: string): void {
  orderMissCache.add(cacheKey(uid, orderId));
}

function isCachedMiss(uid: string, orderId: string): boolean {
  return orderMissCache.has(cacheKey(uid, orderId));
}

export function resetOrderOwnershipCache(): void {
  ownedOrderCache.clear();
  orderMissCache.clear();
}

export async function requireOrderOwnership(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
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

  if (isCachedMiss(uid, orderId)) {
    failure(res, 404, 'NOT_FOUND', `Order ${orderId} not found`);
    return;
  }

  const cached = ownedOrderCache.get(cacheKey(uid, orderId));
  if (cached) {
    (req as OwnedOrderRequest).order = cached;
    next();
    return;
  }

  let found: Awaited<ReturnType<typeof findOrderByOrderId>>;
  try {
    found = await findOrderByOrderId(orderId);
  } catch (err) {
    logger.error(
      `[requireOrderOwnership] Lookup failed for order ${orderId}:`,
      err,
    );
    next(err);
    return;
  }

  if (!found) {
    rememberMiss(uid, orderId);
    failure(res, 404, 'NOT_FOUND', `Order ${orderId} not found`);
    return;
  }

  if (found.data.uid !== uid) {
    failure(res, 403, 'FORBIDDEN', 'You can only cancel your own orders');
    return;
  }

  rememberOwnedOrder(uid, found.data);
  (req as OwnedOrderRequest).order = found.data;
  next();
}
