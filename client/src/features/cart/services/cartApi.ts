import { apiPost, apiPut } from '../../../services/api/apiClient';
import { getFirebaseAuth } from '../../../services/firebase/firebase';

export interface ServerCart {
  items: Array<{
    itemId: string;
    name: string;
    unitPrice: number;
    qty: number;
  }>;
  updatedAt: number;
}

export interface AddItemResult {
  ok: true;
  synced: boolean;
  cart?: ServerCart;
}

const LOCAL_RESULT: AddItemResult = { ok: true, synced: false };

async function currentTokenOrNull(): Promise<string | null> {
  try {
    const user = getFirebaseAuth().currentUser;
    if (!user) {
      return null;
    }
    return await user.getIdToken();
  } catch {
    return null;
  }
}

export async function addItemToCart(itemId: string): Promise<AddItemResult> {
  const token = await currentTokenOrNull();
  if (!token) {
    // No authenticated session yet — keep the pre-auth local-cart behaviour.
    return LOCAL_RESULT;
  }
  const result = await apiPost<{ cart: ServerCart }>(
    '/api/v1/cart/items',
    { itemId },
    { authToken: token },
  );
  return { ok: true, synced: true, cart: result.cart };
}

/**
 * Mirrors the full local cart to the server so payment confirmation can
 * snapshot the exact items the user sees. Quantities of 0 remove the item.
 * Without an authenticated session this is a local no-op.
 */
export async function setCart(
  quantities: Record<string, number>,
): Promise<AddItemResult> {
  const token = await currentTokenOrNull();
  if (!token) {
    return LOCAL_RESULT;
  }
  const items = Object.entries(quantities)
    .filter(([, qty]) => qty > 0)
    .map(([itemId, qty]) => ({ itemId, qty }));
  const result = await apiPut<{ cart: ServerCart }>(
    '/api/v1/cart',
    { items },
    { authToken: token },
  );
  return { ok: true, synced: true, cart: result.cart };
}

export async function setItemQuantity(
  _itemId: string,
  _qty: number,
): Promise<AddItemResult> {
  return LOCAL_RESULT;
}

export async function removeItemFromCart(
  _itemId: string,
): Promise<AddItemResult> {
  return LOCAL_RESULT;
}
