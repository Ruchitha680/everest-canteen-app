export interface OrderLineItem {
  itemId: string;
  name: string;
  unitPriceRupees: number;
  quantity: number;
  lineAmountPaise: number;
}

export type OrderStatus = 'Confirmed' | 'Done';

export interface OrderSummary {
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
