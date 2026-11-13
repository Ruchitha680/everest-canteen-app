import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import type { MenuCategory, MenuItem, ServiceStatus } from '../types';

const DEFAULT_MAX_QUANTITY = 20;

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
