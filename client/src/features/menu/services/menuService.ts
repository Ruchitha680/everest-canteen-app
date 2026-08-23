import type { MenuItem } from '../types';

export function itemsForCategory(
  items: MenuItem[],
  categoryId: string,
): MenuItem[] {
  return items.filter((item) => item.categoryId === categoryId);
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
