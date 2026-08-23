export interface ServerCart {
  items: Array<{
    itemId: string;
    name: string;
    unitPrice: number;
    qty: number;
  }>;
  updatedAt: number;
}

export interface AddItemResult {
  ok: true;
  synced: boolean;
  cart?: ServerCart;
}

const LOCAL_RESULT: AddItemResult = { ok: true, synced: false };

export async function addItemToCart(_itemId: string): Promise<AddItemResult> {
  return LOCAL_RESULT;
}

export async function setItemQuantity(
  _itemId: string,
  _qty: number,
): Promise<AddItemResult> {
  return LOCAL_RESULT;
}

export async function removeItemFromCart(
  _itemId: string,
): Promise<AddItemResult> {
  return LOCAL_RESULT;
}
