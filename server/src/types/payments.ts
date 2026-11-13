export interface CheckoutItemRequest {
  itemId: string;
  quantity: number;
}

export interface CheckoutRequestBody {
  items: CheckoutItemRequest[];
  cookingRequest?: string;
}

export interface CheckoutPrefill {
  email?: string;
}

export interface CheckoutSessionResponse {
  razorpayOrderId: string;
  keyId: string;
  amountPaise: number;
  currency: 'INR';
  displayTotal: string;
  prefill?: CheckoutPrefill;
}

export interface PaymentIntentItem {
  itemId: string;
  name: string;
  unitPriceRupees: number;
  quantity: number;
}

export type PaymentIntentStatus = 'pending' | 'fulfilled' | 'failed';

export interface PaymentIntent {
  uid: string;
  razorpayOrderId: string;
  items: PaymentIntentItem[];
  amountPaise: number;
  currency: 'INR';
  cookingRequest?: string;
  status: PaymentIntentStatus;
  createdAt: string;
  razorpayPaymentId?: string;
  orderId?: string;
  orderDocId?: string;
  failedReason?: string;
}

export interface ConfirmPaymentRequest {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  customerName?: string;
  customerPhone?: string;
  fcmToken?: string;
}
