import { addItemAtomic } from '../models/cartModel';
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
