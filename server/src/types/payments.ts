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
