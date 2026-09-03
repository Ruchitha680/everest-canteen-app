/**
 * Shape shared with the client's MenuItem (client/src/features/menu/types.ts).
 * Kept structurally identical so the API layer is a transparent swap for the
 * current AsyncStorage persistence.
 */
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

/** Internal document layout persisted in the menu store. */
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

/** Service-level availability toggle controlled by the chef (spec 006/007). */
export const CANTEEN_STATUSES = ['open', 'paused'] as const;
export type CanteenStatus = (typeof CANTEEN_STATUSES)[number];

export interface CanteenStatusResponse {
  status: CanteenStatus;
}

export interface UpdateCanteenStatusRequest {
  status: CanteenStatus;
}

/**
 * Shape shared with the client's MenuCategory
 * (client/src/features/menu/types.ts). Custom categories created by the chef
 * have isDefault: false and can be deleted; the built-in categories carry
 * isDefault: true and may not be deleted.
 */
export interface ApiMenuCategory {
  id: string;
  label: string;
  emoji: string;
  isDefault: boolean;
}

/** Internal document layout persisted in the menu category store. */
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

/**
 * The six built-in categories a chef may not delete. The client "All"
 * pseudo-category is a browsing filter only and is never persisted here.
 */
export const DEFAULT_MENU_CATEGORIES: ApiMenuCategory[] = [
  { id: 'breakfast', label: 'Breakfast', emoji: '🍳', isDefault: true },
  { id: 'lunch', label: 'Lunch', emoji: '🥗', isDefault: true },
  { id: 'veg-curries', label: 'Veg Curries', emoji: '🍛', isDefault: true },
  { id: 'snacks', label: 'Snacks', emoji: '🍪', isDefault: true },
  { id: 'drinks', label: 'Drinks', emoji: '🥤', isDefault: true },
  { id: 'specials', label: 'Other', emoji: '🍱', isDefault: true },
];

export interface CreateMenuCategoryRequestBody {
  label: string;
  emoji?: string;
}
