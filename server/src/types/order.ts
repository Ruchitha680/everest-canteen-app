import type { Timestamp } from 'firebase-admin/firestore';

export type OrderStatus = 'Confirmed' | 'Accepted' | 'Done' | 'Cancelled';

export const ONGOING_ORDER_STATUSES: readonly OrderStatus[] = [
  'Confirmed',
  'Accepted',
];

export type RefundStatus =
  'none' | 'pending' | 'processed' | 'failed' | 'skipped';

export type OrderCancelledBy = 'user' | 'chef' | 'system';
export const CHEF_CANCELLATION_REASONS = [
  'out_of_stock',
  'closing_early',
  'other_issue',
] as const;
export type ChefCancellationReason = (typeof CHEF_CANCELLATION_REASONS)[number];

export function isChefCancellationReason(
  value: unknown,
): value is ChefCancellationReason {
  return CHEF_CANCELLATION_REASONS.some((reason) => reason === value);
}

export const AUTO_CANCEL_DELAY_MS = 15 * 60 * 1000;
export const CHEF_ORDER_REMINDER_DELAY_MS = 10 * 60 * 1000;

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
  cancelledAt?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  userNotifiedAt?: string;
  expireAt?: Timestamp;
  items: OrderLineItem[];
  amountPaise: number;
  currency: 'INR';
  cookingRequest?: string;
  cancelledBy?: OrderCancelledBy;
  refundStatus?: RefundStatus;
  refundAmountPaise?: number;
  refundId?: string;
  refundBankReferenceNumber?: string;
  refundRequestedAt?: string;
  refundProcessedAt?: string;
  refundAttempts?: number;
  refundLastError?: string;
  autoCancelAt?: Timestamp;
  autoCancelTaskName?: string;
  chefReminderSentAt?: string;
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
  refundAmountPaise?: number;
  refundBankReferenceNumber?: string;
  items: OrderLineItem[];
  amountPaise: number;
  currency: 'INR';
}

export interface OrderCounts {
  ongoing: number;
  delivered: number;
}

export interface OrdersListResponse {
  orders: OrderSummaryResponse[];
  counts?: OrderCounts;
}
