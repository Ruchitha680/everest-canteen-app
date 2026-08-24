import { ApiError } from '../../../services/api/apiClient';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { apiBaseUrl } from '../../../services/registrationApi';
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

interface ErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
  };
}

async function bearerToken(): Promise<string | null> {
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    return null;
  }
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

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

function failureFor(status: number, body: unknown): ApiError {
  const envelope = (body ?? {}) as ErrorEnvelope;
  const code =
    typeof envelope.error?.code === 'string' ? envelope.error.code : 'UNKNOWN';
  const message =
    typeof envelope.error?.message === 'string' &&
    envelope.error.message.length > 0
      ? envelope.error.message
      : `Request failed with status ${status}`;
  return new ApiError(status, code as ApiError['code'], message);
}

export async function addItemToCart(itemId: string): Promise<AddItemResult> {
  if (!remoteSyncEnabled()) {
    return LOCAL_ONLY_RESULT;
  }

  const token = await bearerToken();
  if (!token) {
    return LOCAL_ONLY_RESULT;
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}/api/v1/cart/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ itemId }),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Network request failed');
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    throw failureFor(response.status, body);
  }

  const cart = parseCart(body);
  if (!cart) {
    throw new ApiError(response.status, 'UNKNOWN', 'Malformed cart response');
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
