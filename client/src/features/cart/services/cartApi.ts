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
    return LOCAL_ONLY_RESULT;
  }
  const token = await currentTokenOrNull();
  if (!token) {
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

/**
 * Removing an item only mutates local quantities. Server persistence happens
 * through the debounced full-cart replace in `setCart` (PUT /api/v1/cart), so
 * this never performs a network call and always reports `synced: false`.
 */
export async function removeCartItemLocally(): Promise<AddItemResult> {
  return LOCAL_ONLY_RESULT;
}
