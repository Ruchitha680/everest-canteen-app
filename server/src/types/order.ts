import type { Timestamp } from 'firebase-admin/firestore';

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
  /** ISO string set when the order transitions to 'Done'. */
  completedAt?: string;
  /**
   * Razorpay order id this order was paid against. Enables idempotent
   * lookup so a webhook delivery and a client confirmation can never
   * create two orders for one payment session.
   */
  razorpayOrderId?: string;
  /** Razorpay payment id captured for this order. */
  razorpayPaymentId?: string;
  /**
   * Firestore Timestamp set to `completedAt + 72h` when the order is marked
   * Done; drives Firestore TTL so completed orders self-delete. Absent while
   * the order is ongoing so TTL never touches 'Confirmed' orders.
   */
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
