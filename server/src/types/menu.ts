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
