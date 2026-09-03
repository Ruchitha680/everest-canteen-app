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

export interface PaymentIntentItem {
  itemId: string;
  name: string;
  unitPriceRupees: number;
  quantity: number;
}

export type PaymentIntentStatus = 'pending' | 'fulfilled' | 'failed';

/**
 * Server-authoritative snapshot of what a customer is being charged at checkout.
 * Stored keyed by `razorpayOrderId` in the `paymentIntents` collection so order
 * confirmation (client-driven or webhook-driven) always builds exactly the
 * items/amount the user paid for — immune to cart desync and menu price churn.
 */
export interface PaymentIntent {
  /** The authenticated user placing the order (matches the order's uid). */
  uid: string;
  razorpayOrderId: string;
  items: PaymentIntentItem[];
  amountPaise: number;
  currency: 'INR';
  status: PaymentIntentStatus;
  createdAt: string;
  /** Populated when a payment is claimed/failed. */
  razorpayPaymentId?: string;
  /** Reference id of the order created when this intent is fulfilled. */
  orderId?: string;
  /** Firestore document id of the fulfilled order (for idempotent reads). */
  orderDocId?: string;
  /** Set when the intent transitions to failed (webhook or verification). */
  failedReason?: string;
}

export interface ConfirmPaymentRequest {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  /**
   * The customer's own display name + phone, captured from their profile at
   * confirmation time so the order carries a resolvable snapshot even when a
   * server-side profile lookup finds nothing.
   */
  customerName?: string;
  customerPhone?: string;
  /**
   * The FCM token of the device that is actively placing the order. When
   * present, the "Order is Preparing" confirmation is delivered only to this
   * exact device/token so the ordering customer is notified on the device they
   * are actually using, rather than every device that has ever registered.
   */
  fcmToken?: string;
}
