import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

import { getRazorpayKeySecret } from '../config/env';
import { getCart } from '../models/cartModel';
import {
  createOrder,
  listOrdersByUid,
  orderIdExists,
} from '../models/orderModel';
import type { ConfirmPaymentRequest } from '../types/payments';
import type {
  OrderDocument,
  OrderLineItem,
  OrderResponse,
  OrdersListResponse,
} from '../types/order';

export class OrderValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderValidationError';
  }
}

const MAX_ORDER_ID_ATTEMPTS = 5;

function signaturesMatch(expected: string, provided: string): boolean {
  const expectedBytes = Buffer.from(expected, 'utf8');
  const providedBytes = Buffer.from(provided, 'utf8');
  if (expectedBytes.length !== providedBytes.length) {
    return false;
  }
  return timingSafeEqual(expectedBytes, providedBytes);
}

async function mintOrderId(): Promise<string> {
  for (let attempt = 0; attempt < MAX_ORDER_ID_ATTEMPTS; attempt += 1) {
    const candidate = `ORD-${randomInt(1000, 10000)}`;
    if (!(await orderIdExists(candidate))) {
      return candidate;
    }
  }
  throw new Error('Unable to allocate a unique order reference');
}

export async function confirmPaymentAndCreateOrder(
  uid: string,
  rawConfirmation: unknown,
): Promise<OrderResponse> {
  const body = (rawConfirmation ?? {}) as Partial<ConfirmPaymentRequest>;
  const razorpayOrderId =
    typeof body.razorpayOrderId === 'string' ? body.razorpayOrderId.trim() : '';
  const razorpayPaymentId =
    typeof body.razorpayPaymentId === 'string'
      ? body.razorpayPaymentId.trim()
      : '';
  const razorpaySignature =
    typeof body.razorpaySignature === 'string'
      ? body.razorpaySignature.trim()
      : '';

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    throw new OrderValidationError('Missing payment confirmation fields');
  }

  const secret = getRazorpayKeySecret();
  const expectedSignature = createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  if (!signaturesMatch(expectedSignature, razorpaySignature)) {
    throw new OrderValidationError('Invalid payment signature');
  }

  const cart = await getCart(uid);
  const items: OrderLineItem[] = (cart?.items ?? []).map((entry) => ({
    itemId: entry.itemId,
    name: entry.name,
    unitPriceRupees: entry.unitPrice,
    quantity: entry.qty,
    lineAmountPaise: Math.round(entry.unitPrice * 100) * entry.qty,
  }));

  if (items.length === 0) {
    throw new OrderValidationError(
      'Cannot place an order without items in the cart',
    );
  }

  const amountPaise = items.reduce(
    (sum, line) => sum + line.lineAmountPaise,
    0,
  );

  const order: OrderDocument = {
    orderId: await mintOrderId(),
    uid,
    status: 'Confirmed',
    createdAt: new Date().toISOString(),
    items,
    amountPaise,
    currency: 'INR',
  };

  await createOrder(order);

  return { order };
}

export async function listOrders(uid: string): Promise<OrdersListResponse> {
  const orders = await listOrdersByUid(uid);
  orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { orders };
}
