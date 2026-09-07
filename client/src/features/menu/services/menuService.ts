import type { MenuItem } from '../types';
import type { Role } from '../../auth/types';
import { ALL_CATEGORY_ID } from '../data/menuData';

export function itemsForCategory(
  items: MenuItem[],
  categoryId: string,
  role?: Role,
): MenuItem[] {
  const filtered =
    categoryId === ALL_CATEGORY_ID
      ? items
      : items.filter((item) => item.categoryId === categoryId);

  if (role === 'chef') {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    if (a.isAvailable !== b.isAvailable) {
      return a.isAvailable ? -1 : 1;
    }
    return 0;
  });
}

export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.floor(value));
}

export function formatPrice(price: number): string {
  return `₹${price}`;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
