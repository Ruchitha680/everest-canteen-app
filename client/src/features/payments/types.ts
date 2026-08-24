export interface CheckoutItemPayload {
  itemId: string;
  quantity: number;
}

export interface CheckoutSession {
  razorpayOrderId: string;
  keyId: string;
  amountPaise: number;
  currency: 'INR';
  displayTotal: string;
}

export type CheckoutConfirmation = {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
};

export type CheckoutResult =
  | { kind: 'success'; confirmation: CheckoutConfirmation }
  | { kind: 'cancelled' }
  | { kind: 'failed'; message?: string };
