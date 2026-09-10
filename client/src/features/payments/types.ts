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
  /**
   * The signed-in customer's own display name + phone, captured from their
   * profile so the order can carry a resolvable snapshot in Firestore even
   * when a server-side profile lookup is unavailable.
   */
  customerName?: string;
  customerPhone?: string;
  /**
   * The FCM token of the device actively placing the order, so the "Order is
   * Preparing" notification reaches exactly the device that placed it.
   */
  fcmToken?: string;
};

export type CheckoutResult =
  | { kind: 'success'; confirmation: CheckoutConfirmation }
  | { kind: 'cancelled' }
  | { kind: 'unconfirmed'; message?: string }
  | { kind: 'failed'; message?: string };
