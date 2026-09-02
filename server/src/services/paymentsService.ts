import { getRazorpayKeyId, getRazorpayKeySecret } from '../config/env';
import { createPaymentIntent } from '../models/paymentIntentModel';
import { getMenuItem } from '../models/menuModel';
import type {
  CheckoutItemRequest,
  CheckoutSessionResponse,
  PaymentIntentItem,
} from '../types/payments';
import { MenuItemNotFoundError, MenuItemUnavailableError } from './cartService';

export class CheckoutValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CheckoutValidationError';
  }
}

export class PaymentProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaymentProviderError';
  }
}

export { MenuItemNotFoundError, MenuItemUnavailableError };

const RAZORPAY_ORDERS_URL = 'https://api.razorpay.com/v1/orders';

function mergeAndValidateItems(rawItems: unknown): Map<string, number> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new CheckoutValidationError('items must be a non-empty array');
  }

  const merged = new Map<string, number>();
  for (const raw of rawItems) {
    const entry = (raw ?? {}) as Partial<CheckoutItemRequest>;
    const itemId = typeof entry.itemId === 'string' ? entry.itemId.trim() : '';
    const quantity = entry.quantity;

    if (!itemId) {
      throw new CheckoutValidationError('itemId is required');
    }
    if (
      typeof quantity !== 'number' ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      throw new CheckoutValidationError(
        'quantity must be an integer of at least 1',
      );
    }

    merged.set(itemId, (merged.get(itemId) ?? 0) + quantity);
  }

  return merged;
}

export async function createCheckoutSession(
  uid: string,
  rawItems: unknown,
): Promise<CheckoutSessionResponse> {
  const merged = mergeAndValidateItems(rawItems);

  const intentItems: PaymentIntentItem[] = [];
  let amountPaise = 0;
  for (const [itemId, quantity] of merged) {
    const item = await getMenuItem(itemId);
    if (!item) {
      throw new MenuItemNotFoundError(
        `Menu item "${itemId}" is not on the menu`,
      );
    }
    if (!item.available) {
      throw new MenuItemUnavailableError(
        `${item.name} is currently unavailable`,
      );
    }
    intentItems.push({
      itemId,
      name: item.name,
      unitPriceRupees: item.price,
      quantity,
    });
    amountPaise += Math.round(item.price * 100) * quantity;
  }

  let keyId: string;
  let keySecret: string;
  try {
    keyId = getRazorpayKeyId();
    keySecret = getRazorpayKeySecret();
  } catch {
    throw new PaymentProviderError('payment provider not configured');
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  let providerResponse: Response;
  try {
    providerResponse = await fetch(RAZORPAY_ORDERS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: `rcpt_${uid.slice(0, 12)}_${Date.now()}`,
      }),
    });
  } catch {
    throw new PaymentProviderError('payment provider unreachable');
  }

  if (!providerResponse.ok) {
    throw new PaymentProviderError('payment provider rejected the order');
  }

  const payload = (await providerResponse.json()) as { id?: unknown };
  if (typeof payload.id !== 'string' || !payload.id) {
    throw new PaymentProviderError(
      'payment provider returned an invalid order',
    );
  }

  // Snapshot the charged items into a dedicated payment intent keyed by the
  // razorpay order id. Order confirmation (client-driven or via webhook) builds
  // the order from this intent — never from the mutable server cart — so the
  // confirmed order always matches exactly what the customer was charged.
  await createPaymentIntent({
    uid: uid.trim(),
    razorpayOrderId: payload.id,
    items: intentItems,
    amountPaise,
    currency: 'INR',
    status: 'pending',
    createdAt: new Date().toISOString(),
  });

  return {
    razorpayOrderId: payload.id,
    keyId,
    amountPaise,
    currency: 'INR',
    displayTotal: `₹${(amountPaise / 100).toFixed(2)}`,
  };
}
