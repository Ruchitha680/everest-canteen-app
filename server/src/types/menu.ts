
export interface ApiMenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  minQuantity: number | null;
  maxQuantity: number | null;
}

export interface MenuRecord extends ApiMenuItem {
  branchId: string;
  createdAt: number;
  updatedAt: number;
}

export interface CreateMenuItemRequest {
  id?: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string | null;
  minQuantity?: number | null;
  maxQuantity?: number | null;
}

export interface UpdateMenuItemRequest {
  categoryId?: string;
  name?: string;
  description?: string;
  price?: number;
  imageUrl?: string | null;
  isAvailable?: boolean;
  minQuantity?: number | null;
  maxQuantity?: number | null;
}

export interface SeedMenuRequest {
  items: Array<ApiMenuItem>;
}

export interface SeedMenuResponse {
  added: number;
  skipped: number;
}

export const CANTEEN_STATUSES = ['open', 'paused'] as const;
export type CanteenStatus = (typeof CANTEEN_STATUSES)[number];

export interface UpdateCanteenStatusRequest {
  status: CanteenStatus;
}

export interface ApiMenuCategory {
  id: string;
  label: string;
  emoji: string;
  isDefault: boolean;
}

export interface MenuCategoryRecord extends ApiMenuCategory {
  branchId: string;
  createdAt: number;
  updatedAt: number;
}

export interface CreateMenuCategoryRequest {
  id?: string;
  label: string;
  emoji?: string;
}

export const DEFAULT_MENU_CATEGORIES: ApiMenuCategory[] = [
  { id: 'breakfast', label: 'Breakfast', emoji: '🍳', isDefault: true },
  { id: 'lunch', label: 'Lunch', emoji: '🥗', isDefault: true },
  { id: 'veg-curries', label: 'Veg Curries', emoji: '🍛', isDefault: true },
  { id: 'snacks', label: 'Snacks', emoji: '🍪', isDefault: true },
  { id: 'drinks', label: 'Drinks', emoji: '🥤', isDefault: true },
  { id: 'specials', label: 'Other', emoji: '🍱', isDefault: true },
];
