export type StatusTab = 'ongoing' | 'delivered' | 'cancelled';

export interface CartLine {
  id: string;
  name: string;
  price: number;
  imageUrl: string | null;
  qty: number;
  minQuantity: number | null;
  maxQuantity: number | null;
  isUnavailable: boolean;
  isBelowMinimum: boolean;
  requiredMinimum: number | null;
}

export interface CartTotals {
  totalItems: number;
  formattedTotal: string;
  countLabel: string;
}

export interface OrderLineItem {
  itemId: string;
  name: string;
  unitPriceRupees: number;
  quantity: number;
  lineAmountPaise: number;
}

export type OrderStatus = 'Confirmed' | 'Accepted' | 'Done' | 'Cancelled';

export type RefundStatus =
  'none' | 'pending' | 'processed' | 'failed' | 'skipped';

export type OrderCancelledBy = 'user' | 'chef';

export interface OrderSummary {
  orderId: string;
  uid: string;
  userName?: string;
  userPhone?: string;
  status: OrderStatus;
  createdAt: string;
  completedAt?: string;
  cancelledAt?: string;
  razorpayOrderId?: string;
  items: OrderLineItem[];
  amountPaise: number;
  currency: 'INR';
  cookingRequest?: string;
  razorpayPaymentId?: string;
  cancelledBy?: OrderCancelledBy;
  refundStatus?: RefundStatus;
  refundId?: string;
  refundBankReferenceNumber?: string;
  refundAmountPaise?: number;
  refundAttempts?: number;
  refundProcessedAt?: string;
  refundRequestedAt?: string;
}

export type PaymentPopupVariant = 'success' | 'error';

export interface PaymentPopup {
  variant: PaymentPopupVariant;
  title: string;
  message: string;
  amount?: string;
}

export interface OrderCounts {
  ongoing: number;
  delivered: number;
}

export interface OrderListResponse {
  orders: OrderSummary[];
  counts?: OrderCounts;
}

export interface OrderStatusUpdateResponse {
  order: OrderSummary;
}
