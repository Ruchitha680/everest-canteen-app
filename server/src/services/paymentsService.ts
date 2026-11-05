import { createPaymentIntent } from '../models/paymentIntentModel';
import { getMenuItem } from '../models/menuModel';
import type {
  CheckoutItemRequest,
  CheckoutSessionResponse,
  PaymentIntentItem,
} from '../types/payments';
import { MenuItemNotFoundError, MenuItemUnavailableError } from './cartService';
import { RAZORPAY_ORDERS_URL, razorpayCredentials } from './razorpayClient';
import { formatRupees } from '../utils/currency';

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

const MAX_COOKING_REQUEST_LENGTH = 200;

interface MergedCheckoutItem {
  itemId: string;
  quantity: number;
}

function normalizeCookingRequest(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new CheckoutValidationError('cookingRequest must be a string');
  }
  const trimmed = value.trim();
  if (trimmed.length > MAX_COOKING_REQUEST_LENGTH) {
    throw new CheckoutValidationError(
      'cookingRequest must be at most 200 characters',
    );
  }
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizePrefillEmail(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.includes('@') ? trimmed : undefined;
}

function mergeAndValidateItems(
  rawItems: unknown,
): Map<string, MergedCheckoutItem> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new CheckoutValidationError('items must be a non-empty array');
  }

  const merged = new Map<string, MergedCheckoutItem>();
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

    const existing = merged.get(itemId);
    merged.set(itemId, {
      itemId,
      quantity: (existing?.quantity ?? 0) + quantity,
    });
  }

  return merged;
}

export async function createCheckoutSession(
  uid: string,
  rawItems: unknown,
  rawCookingRequest?: unknown,
  rawEmail?: unknown,
): Promise<CheckoutSessionResponse> {
  const merged = mergeAndValidateItems(rawItems);
  const cookingRequest = normalizeCookingRequest(rawCookingRequest);
  const prefillEmail = normalizePrefillEmail(rawEmail);

  const intentItems: PaymentIntentItem[] = [];
  let amountPaise = 0;
  for (const entry of merged.values()) {
    const item = await getMenuItem(entry.itemId);
    if (!item) {
      throw new MenuItemNotFoundError(
        `Menu item "${entry.itemId}" is not on the menu`,
      );
    }
    if (!item.available) {
      throw new MenuItemUnavailableError(
        `${item.name} is currently unavailable`,
      );
    }
    intentItems.push({
      itemId: entry.itemId,
      name: item.name,
      unitPriceRupees: item.price,
      quantity: entry.quantity,
    });
    amountPaise += Math.round(item.price * 100) * entry.quantity;
  }

  const credentials = await razorpayCredentials();
  if (credentials === null) {
    throw new PaymentProviderError('payment provider not configured');
  }

  let providerResponse: Response;
  try {
    providerResponse = await fetch(RAZORPAY_ORDERS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: credentials.authHeader,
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
    ...(cookingRequest !== undefined ? { cookingRequest } : {}),
    status: 'pending',
    createdAt: new Date().toISOString(),
  });

  return {
    razorpayOrderId: payload.id,
    keyId: credentials.keyId,
    amountPaise,
    currency: 'INR',
    displayTotal: formatRupees(amountPaise),
    ...(prefillEmail ? { prefill: { email: prefillEmail } } : {}),
  };
}
