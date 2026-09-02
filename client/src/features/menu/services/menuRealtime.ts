import { Platform } from 'react-native';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import { remoteSyncEnabled } from './menuApi';
import type { MenuItem, ServiceStatus } from '../types';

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
