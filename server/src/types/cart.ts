/** Shared cart vocabulary for the /api/v1/cart endpoints (see data-model.md). */

export interface CartItemEntry {
  itemId: string;
  name: string;
  unitPrice: number;
  qty: number;
}

export interface CartDocument {
  items: CartItemEntry[];
  updatedAt: number;
}

/** Shape stored under menuItems/{id} by the seed script (read-only here). */
export interface MenuItemDocument {
  id: string;
  name: string;
  price: number;
  available: boolean;
}

export type AddCartItemRequest = { itemId?: unknown };

export interface CartResponse {
  cart: {
    items: Array<{
      itemId: string;
      name: string;
      unitPrice: number;
      qty: number;
    }>;
    updatedAt: number;
  };
}
