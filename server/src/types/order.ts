export type OrderStatus = 'Confirmed' | 'Done';

export interface OrderLineItem {
  itemId: string;
  name: string;
  unitPriceRupees: number;
  quantity: number;
  lineAmountPaise: number;
}

export interface OrderDocument {
  orderId: string;
  uid: string;
  userName?: string;
  userPhone?: string;
  status: OrderStatus;
  createdAt: string;
  items: OrderLineItem[];
  amountPaise: number;
  currency: 'INR';
}

export interface OrderResponse {
  order: OrderDocument;
}

export interface OrdersListResponse {
  orders: OrderDocument[];
}
