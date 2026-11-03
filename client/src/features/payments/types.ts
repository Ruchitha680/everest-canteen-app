export interface CheckoutItemPayload {
  itemId: string;
  quantity: number;
}

export interface CheckoutPrefill {
  email?: string;
}

export interface CheckoutSession {
  razorpayOrderId: string;
  keyId: string;
  amountPaise: number;
  currency: 'INR';
  displayTotal: string;
  prefill?: CheckoutPrefill;
}

export type CheckoutConfirmation = {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  customerName?: string;
  customerPhone?: string;
  fcmToken?: string;
};

export type CheckoutResult =
  | { kind: 'success'; confirmation: CheckoutConfirmation }
  | { kind: 'cancelled' }
  | { kind: 'unconfirmed'; message?: string }
  | { kind: 'failed'; message?: string };
