import { addItemAtomic, getCart, replaceCart } from '../models/cartModel';
import { getMenuItem } from '../models/menuModel';
import type { CartResponse } from '../types/cart';

export class CartValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CartValidationError';
  }
}

export class MenuItemNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MenuItemNotFoundError';
  }
}

export class MenuItemUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MenuItemUnavailableError';
  }
}

export async function addItemToCart(
  uid: string,
  rawItemId: unknown,
): Promise<CartResponse> {
  const itemId = typeof rawItemId === 'string' ? rawItemId.trim() : '';

  if (!itemId) {
    throw new CartValidationError('itemId is required');
  }

  const item = await getMenuItem(itemId);

  if (!item) {
    throw new MenuItemNotFoundError(`Menu item "${itemId}" is not on the menu`);
  }

  if (!item.available) {
    throw new MenuItemUnavailableError(`${item.name} is currently unavailable`);
  }

  const stored = await addItemAtomic(uid.trim(), {
    itemId,
    name: item.name,
    unitPrice: item.price,
  });

  return {
    cart: {
      items: stored.items.map(({ itemId, name, unitPrice, qty }) => ({
        itemId,
        name,
        unitPrice,
        qty,
      })),
      updatedAt: stored.updatedAt,
    },
  };
}

export type GetCartResult =
  | {
      cart: CartResponse['cart'];
    }
  | { cart: null };

export async function getCartForUser(uid: string): Promise<GetCartResult> {
  const trimmedUid = uid.trim();
  const stored = await getCart(trimmedUid);
  if (!stored) {
    return { cart: null };
  }
  return {
    cart: {
      items: stored.items.map(({ itemId, name, unitPrice, qty }) => ({
        itemId,
        name,
        unitPrice,
        qty,
      })),
      updatedAt: stored.updatedAt,
    },
  };
}

export async function setCart(
  uid: string,
  rawItems: unknown,
): Promise<CartResponse> {
  if (!Array.isArray(rawItems)) {
    throw new CartValidationError('items must be a list of {itemId, qty}');
  }

  const quantities = new Map<string, number>();
  for (const raw of rawItems) {
    const entry = (raw ?? {}) as { itemId?: unknown; qty?: unknown };
    const itemId = typeof entry.itemId === 'string' ? entry.itemId.trim() : '';
    const qty =
      typeof entry.qty === 'number' && Number.isInteger(entry.qty)
        ? entry.qty
        : NaN;
    if (!itemId || Number.isNaN(qty) || qty < 0) {
      throw new CartValidationError(
        'each item needs a non-empty itemId and an integer qty >= 0',
      );
    }
    quantities.set(itemId, Math.min(qty, (quantities.get(itemId) ?? 0) + qty));
  }

  const stored: Array<{
    itemId: string;
    name: string;
    unitPrice: number;
    qty: number;
  }> = [];

  for (const [itemId, qty] of quantities) {
    if (qty === 0) {
      continue;
    }
    const item = await getMenuItem(itemId);
    if (!item) {
      throw new MenuItemNotFoundError(
        `Menu item "${itemId}" is not on the menu`,
      );
    }
    if (!item.available) {
      continue;
    }
    stored.push({ itemId, name: item.name, unitPrice: item.price, qty });
  }

  await replaceCart(uid.trim(), stored);

  return { cart: { items: stored, updatedAt: Date.now() } };
}
