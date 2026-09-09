import { Platform } from 'react-native';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import { subscribeToSseStream } from '../../../services/api/sseClient';
import { remoteSyncEnabled } from './menuApi';
import type { MenuCategory, MenuItem, ServiceStatus } from '../types';

/** Default ceiling applied to menu items that predate the maxQuantity field. */
const DEFAULT_MAX_QUANTITY = 20;

/**
 * Live Firestore subscriptions for the shared menu (spec 007 follow-up).
 *
 * Web uses the Firebase JS SDK's onSnapshot listeners: the server pushes
 * changes instantly, replacing the 2-second poll as the primary channel.
 * Android keeps polling (menuMenuSync) until a native Firestore client is
 * available.
 */

export function realtimeMenuSupported(): boolean {
  return Platform.OS === 'web' && remoteSyncEnabled();
}

export function realtimeMenuItemsSSESupported(): boolean {
  return Platform.OS !== 'web' && remoteSyncEnabled();
}

export function realtimeMenuCategoriesSSESupported(): boolean {
  return Platform.OS !== 'web' && remoteSyncEnabled();
}

function toMenuItem(id: string, data: unknown): MenuItem | null {
  if (typeof data !== 'object' || data === null) {
    return null;
  }
  const record = data as Record<string, unknown>;
  if (
    typeof record.categoryId !== 'string' ||
    typeof record.name !== 'string' ||
    typeof record.description !== 'string' ||
    typeof record.price !== 'number'
  ) {
    return null;
  }
  return {
    id,
    categoryId: record.categoryId,
    name: record.name,
    description: record.description,
    price: record.price,
    imageUrl: typeof record.imageUrl === 'string' ? record.imageUrl : null,
    isAvailable: record.isAvailable !== false,
    minQuantity:
      typeof record.minQuantity === 'number' ? record.minQuantity : null,
    // Legacy docs predating the maxQuantity field carry no value; default
    // them to the standard ceiling so the "+" button is always bounded.
    maxQuantity:
      typeof record.maxQuantity === 'number'
        ? record.maxQuantity
        : DEFAULT_MAX_QUANTITY,
  };
}

function toMenuCategory(id: string, data: unknown): MenuCategory | null {
  if (typeof data !== 'object' || data === null) {
    return null;
  }
  const record = data as Record<string, unknown>;
  if (typeof record.label !== 'string') {
    return null;
  }
  return {
    id,
    label: record.label,
    emoji:
      typeof record.emoji === 'string' && record.emoji !== ''
        ? record.emoji
        : '🍽️',
    isDefault: record.isDefault === true,
  };
}

/**
 * Subscribes to the shared menuItems collection. Returns an unsubscribe
 * function; server-side Admin SDK writes appear here within moments and
 * clients hold read-only rules, so this is receive-only by design.
 */
export function subscribeRemoteMenu(
  onItems: (items: MenuItem[]) => void,
  onError?: () => void,
): () => void {
  const menuQuery = query(
    collection(getFirebaseFirestore(), 'menuItems'),
    orderBy('createdAt', 'asc'),
  );
  return onSnapshot(
    menuQuery,
    (snapshot) => {
      const items = snapshot.docs
        .map((doc) => toMenuItem(doc.id, doc.data()))
        .filter((item): item is MenuItem => item !== null);
      onItems(items);
    },
    () => onError?.(),
  );
}

/**
 * Subscribes to the shared menuCategories collection so chef-created
 * categories appear on open screens without a reload. Mirrors the menuItems
 * channel: the server writes via the Admin SDK and clients hold read-only
 * rules, so this is receive-only by design.
 */
export function subscribeRemoteMenuCategories(
  onCategories: (categories: MenuCategory[]) => void,
  onError?: () => void,
): () => void {
  const categoryQuery = query(
    collection(getFirebaseFirestore(), 'menuCategories'),
    orderBy('createdAt', 'asc'),
  );
  return onSnapshot(
    categoryQuery,
    (snapshot) => {
      const categories = snapshot.docs
        .map((doc) => toMenuCategory(doc.id, doc.data()))
        .filter((category): category is MenuCategory => category !== null);
      onCategories(categories);
    },
    () => onError?.(),
  );
}

/**
 * Live-follows the chef's Open/Paused decision stored in
 * `config/serviceStatus`. Same prerequisites as the menu channel; the
 * snapshot handler ignores malformed or missing documents.
 */
export function subscribeRemoteCanteenStatus(
  onStatus: (status: ServiceStatus) => void,
  onError?: () => void,
): () => void {
  return onSnapshot(
    doc(getFirebaseFirestore(), 'config', 'serviceStatus'),
    (snapshot) => {
      const status = snapshot.data()?.status;
      if (status === 'open' || status === 'paused') {
        onStatus(status);
      }
    },
    () => onError?.(),
  );
}

/**
 * Android's live menu items channel via Server-Sent Events (mirror of the
 * web Firestore snapshot). The server pushes the full `{ items }` list on
 * connect and again on every chef change; each push replaces the client's
 * cached list. Returns an unsubscribe function.
 */
export function subscribeRemoteMenuItemsSSE(
  onItems: (items: MenuItem[]) => void,
  onError?: () => void,
): () => void {
  return subscribeToSseStream({
    path: '/api/v1/menu/items/stream',
    onPayload: (payload) => {
      const raw = (payload as { items?: unknown } | null)?.items;
      if (!Array.isArray(raw)) {
        return;
      }
      const items = raw
        .map((entry) =>
          toMenuItem(
            (entry as { id?: unknown })?.id === undefined
              ? ''
              : String((entry as { id: unknown }).id),
            entry,
          ),
        )
        .filter((item): item is MenuItem => item !== null);
      onItems(items);
    },
    onError,
  });
}

/**
 * Android's live menu categories channel via Server-Sent Events. The server
 * pushes the full defaults + customs list on connect and on every chef
 * change; the client's category storage merges/saves it as usual.
 */
export function subscribeRemoteMenuCategoriesSSE(
  onCategories: (categories: MenuCategory[]) => void,
  onError?: () => void,
): () => void {
  return subscribeToSseStream({
    path: '/api/v1/menu/categories/stream',
    onPayload: (payload) => {
      const raw = (payload as { categories?: unknown } | null)?.categories;
      if (!Array.isArray(raw)) {
        return;
      }
      const categories = raw
        .map((entry) =>
          toMenuCategory(
            (entry as { id?: unknown })?.id === undefined
              ? ''
              : String((entry as { id: unknown }).id),
            entry,
          ),
        )
        .filter((category): category is MenuCategory => category !== null);
      onCategories(categories);
    },
    onError,
  });
}
