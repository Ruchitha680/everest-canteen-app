export interface CheckoutItemRequest {
  itemId: string;
  quantity: number;
}

export interface CheckoutSessionRequest {
  items: CheckoutItemRequest[];
}

export interface CheckoutSessionResponse {
  razorpayOrderId: string;
  keyId: string;
  amountPaise: number;
  currency: 'INR';
  displayTotal: string;
}

export interface ConfirmPaymentRequest {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}
