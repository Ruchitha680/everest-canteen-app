import type { Timestamp } from 'firebase-admin/firestore';

export type OrderStatus = 'Confirmed' | 'Accepted' | 'Done';

export const ONGOING_ORDER_STATUSES: readonly OrderStatus[] = [
  'Confirmed',
  'Accepted',
];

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
  completedAt?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  userNotifiedAt?: string;
  expireAt?: Timestamp;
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
