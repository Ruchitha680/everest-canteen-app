import type { MenuCategory } from '../types';
import { apiBaseUrl } from '../../../services/registrationApi';
import { remoteSyncEnabled, writeHeaders } from './menuApi';

/**
 * Remote menu category sync over the Express API. Mirrors the item helpers in
 * menuApi.ts: failures are non-fatal and remote traffic is gated behind
 * EXPO_PUBLIC_MENU_REMOTE_SYNC=on.
 */

function parseCategories(payload: unknown): MenuCategory[] | null {
  if (
    payload === null ||
    typeof payload !== 'object' ||
    !Array.isArray((payload as { categories?: unknown }).categories)
  ) {
    return null;
  }
  const categories = (payload as { categories: unknown[] }).categories.filter(
    (entry): entry is MenuCategory =>
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as MenuCategory).id === 'string' &&
      typeof (entry as MenuCategory).label === 'string',
  );
  return categories;
}

export async function fetchRemoteCategories(): Promise<MenuCategory[] | null> {
  if (!remoteSyncEnabled()) {
    return null;
  }
  try {
    const response = await fetch(`${apiBaseUrl()}/api/v1/menu/categories`);
    if (!response.ok) {
      return null;
    }
    return parseCategories(await response.json());
  } catch {
    return null;
  }
}

export function pushNewCategory(category: MenuCategory): Promise<boolean> {
  if (!remoteSyncEnabled()) {
    return Promise.resolve(false);
  }
  return writeHeaders().then((headers) =>
    fetch(`${apiBaseUrl()}/api/v1/menu/categories`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        id: category.id,
        label: category.label,
        emoji: category.emoji,
      }),
    })
      .then((response) => response.ok)
      .catch(() => false),
  );
}

export function pushCategoryDelete(id: string): Promise<boolean> {
  if (!remoteSyncEnabled()) {
    return Promise.resolve(false);
  }
  return writeHeaders().then((headers) =>
    fetch(`${apiBaseUrl()}/api/v1/menu/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    })
      .then((response) => response.ok)
      .catch(() => false),
  );
}
