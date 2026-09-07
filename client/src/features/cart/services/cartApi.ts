import {
  ApiError,
  apiGet,
  apiPost,
  apiPut,
} from '../../../services/api/apiClient';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { remoteSyncEnabled } from '../../menu/services/menuApi';

export interface ServerCartItem {
  itemId: string;
  name: string;
  unitPrice: number;
  qty: number;
}

export interface ServerCart {
  items: ServerCartItem[];
  updatedAt: number;
}

export interface AddItemResult {
  ok: true;
  synced: boolean;
  cart?: ServerCart;
}

const LOCAL_ONLY_RESULT: AddItemResult = { ok: true, synced: false };

/** Validates a server cart payload so malformed responses never reach the
 * cart context (guards carried over from the raw-fetch implementation). */
function parseCart(payload: unknown): ServerCart | null {
  const cart = (payload as { cart?: unknown } | null)?.cart;
  if (typeof cart !== 'object' || cart === null) {
    return null;
  }
  const raw = cart as { items?: unknown; updatedAt?: unknown };
  if (!Array.isArray(raw.items) || typeof raw.updatedAt !== 'number') {
    return null;
  }
  const items = raw.items.filter(
    (entry): entry is ServerCartItem =>
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as ServerCartItem).itemId === 'string' &&
      typeof (entry as ServerCartItem).name === 'string' &&
      typeof (entry as ServerCartItem).unitPrice === 'number' &&
      typeof (entry as ServerCartItem).qty === 'number',
  );
  if (items.length !== raw.items.length) {
    return null;
  }
  return { items, updatedAt: raw.updatedAt };
}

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

function malformedCartError(): ApiError {
  return new ApiError(200, 'UNKNOWN', 'Malformed cart response');
}

/**
 * Fetches the user's server-side cart. Returns null when the user has no
 * server cart yet (or remote sync / auth is unavailable) so callers can
 * distinguish "no cart on server" from "empty cart".
 */
export async function getCart(): Promise<ServerCart | null> {
  if (!remoteSyncEnabled()) {
    return null;
  }
  const token = await currentTokenOrNull();
  if (!token) {
    return null;
  }
  const result = await apiGet<{ cart: unknown }>('/api/v1/cart', {
    authToken: token,
  });
  if (result.cart === null || result.cart === undefined) {
    return null;
  }
  const cart = parseCart(result);
  if (!cart) {
    throw malformedCartError();
  }
  return cart;
}

export async function addItemToCart(itemId: string): Promise<AddItemResult> {
  if (!remoteSyncEnabled()) {
    // Env-gated sync stays off — pure local cart behaviour.
    return LOCAL_ONLY_RESULT;
  }
  const token = await currentTokenOrNull();
  if (!token) {
    // No authenticated session yet — keep the pre-auth local-cart behaviour.
    return LOCAL_ONLY_RESULT;
  }
  const result = await apiPost<{ cart: unknown }>(
    '/api/v1/cart/items',
    { itemId },
    { authToken: token },
  );
  const cart = parseCart(result);
  if (!cart) {
    throw malformedCartError();
  }
  return { ok: true, synced: true, cart };
}

/**
 * Mirrors the full local cart to the server so payment confirmation can
 * snapshot the exact items the user sees. Quantities of 0 remove the item.
 * Without an authenticated session this is a local no-op.
 */
export async function setCart(
  quantities: Record<string, number>,
): Promise<AddItemResult> {
  if (!remoteSyncEnabled()) {
    return LOCAL_ONLY_RESULT;
  }
  const token = await currentTokenOrNull();
  if (!token) {
    return LOCAL_ONLY_RESULT;
  }
  const items = Object.entries(quantities)
    .filter(([, qty]) => qty > 0)
    .map(([itemId, qty]) => ({ itemId, qty }));
  const result = await apiPut<{ cart: unknown }>(
    '/api/v1/cart',
    { items },
    { authToken: token },
  );
  const cart = parseCart(result);
  if (!cart) {
    throw malformedCartError();
  }
  return { ok: true, synced: true, cart };
}

export async function setItemQuantity(
  _itemId: string,
  _qty: number,
): Promise<AddItemResult> {
  return LOCAL_ONLY_RESULT;
}

export async function removeItemFromCart(
  _itemId: string,
): Promise<AddItemResult> {
  return LOCAL_ONLY_RESULT;
}
