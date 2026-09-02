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

export interface MenuItemDocument {
  id: string;
  name: string;
  price: number;
  available: boolean;
  minQuantity: number | null;
  /** Optional for now: cart/order services don't enforce a ceiling yet. */
  maxQuantity?: number | null;
  categoryId: string;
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
