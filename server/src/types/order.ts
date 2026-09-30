import type { Timestamp } from 'firebase-admin/firestore';

export type OrderStatus = 'Confirmed' | 'Accepted' | 'Done' | 'Cancelled';

export const ONGOING_ORDER_STATUSES: readonly OrderStatus[] = [
  'Confirmed',
  'Accepted',
];

export type RefundStatus =
  'none' | 'pending' | 'processed' | 'failed' | 'skipped';

export type OrderCancelledBy = 'user' | 'chef';

export interface OrderLineItem {
  itemId: string;
  name: string;
  unitPriceRupees: number;
  quantity: number;
  lineAmountPaise: number;
}

export type OrderCancelledBy = 'customer' | 'chef';

export type RefundStatus = 'not-required' | 'pending' | 'refunded' | 'failed';

export interface OrderDocument {
  orderId: string;
  uid: string;
  userName?: string;
  userPhone?: string;
  status: OrderStatus;
  createdAt: string;
  completedAt?: string;
  cancelledAt?: string;
  cancelledBy?: OrderCancelledBy;
  cancelReason?: string;
  refundStatus?: RefundStatus;
  refundId?: string;
  refundedAt?: string;
  refundFailureReason?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  userNotifiedAt?: string;
  expireAt?: Timestamp;
  items: OrderLineItem[];
  amountPaise: number;
  currency: 'INR';
  cancelledBy?: OrderCancelledBy;
  refundStatus?: RefundStatus;
  refundAmountPaise?: number;
  refundId?: string;
  refundRequestedAt?: string;
  refundProcessedAt?: string;
  refundAttempts?: number;
  refundLastError?: string;
}

export interface OrderResponse {
  order: OrderDocument;
}

export interface OrderSummaryResponse {
  orderId: string;
  uid: string;
  userName?: string;
  userPhone?: string;
  status: OrderStatus;
  createdAt: string;
  completedAt?: string;
  cancelledAt?: string;
  cancelledBy?: OrderCancelledBy;
  refundStatus?: RefundStatus;
  items: OrderLineItem[];
  amountPaise: number;
  currency: 'INR';
}

export interface OrdersListResponse {
  orders: OrderSummaryResponse[];
}
