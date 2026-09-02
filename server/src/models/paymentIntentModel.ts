import { getCanteenFirestore } from '../config/firebase';
import { Timestamp } from 'firebase-admin/firestore';
import type { PaymentIntent } from '../types/payments';
import type { OrderDocument } from '../types/order';
import { mintOrderId } from './orderModel';

/**
 * Abandoned payment intents self-delete via Firestore TTL. There is no hard
 * upper bound on how long a razorpay order can be paid, but a 72h window far
 * exceeds any real checkout/confirm gap while keeping orphans bounded.
 */
export const PAYMENT_INTENT_TTL_HOURS = 72;

export class PaymentIntentMissingError extends Error {
  constructor() {
    super('Payment session not found');
    this.name = 'PaymentIntentMissingError';
  }
}

export class PaymentIntentFulfilledError extends Error {
  constructor() {
    super('Payment session already fulfilled');
    this.name = 'PaymentIntentFulfilledError';
  }
}

export class PaymentIntentRejectedError extends Error {
  constructor() {
    super('Payment session was marked failed');
    this.name = 'PaymentIntentRejectedError';
  }
}

function paymentIntentDoc(razorpayOrderId: string) {
  return getCanteenFirestore()
    .collection('paymentIntents')
    .doc(razorpayOrderId);
}

export async function createPaymentIntent(
  intent: PaymentIntent,
): Promise<void> {
  await paymentIntentDoc(intent.razorpayOrderId).set({
    ...intent,
    expireAt: Timestamp.fromDate(
      new Date(Date.now() + PAYMENT_INTENT_TTL_HOURS * 60 * 60 * 1000),
    ),
  });
}

export async function getPaymentIntent(
  razorpayOrderId: string,
): Promise<PaymentIntent | null> {
  const snapshot = await paymentIntentDoc(razorpayOrderId).get();
  if (!snapshot.exists) {
    return null;
  }
  return snapshot.data() as PaymentIntent;
}

export async function markPaymentIntentFailed(
  razorpayOrderId: string,
  paymentId: string,
  reason: string,
): Promise<void> {
  await paymentIntentDoc(razorpayOrderId).update({
    status: 'failed',
    ...(paymentId ? { razorpayPaymentId: paymentId } : {}),
    failedReason: reason,
  });
}

export type PaymentIntentClaim =
  | { kind: 'created'; order: OrderDocument; orderDocId: string }
  | { kind: 'existing'; order: OrderDocument; orderDocId: string };

/**
 * Atomically creates exactly one order for a paid checkout intent and flips
 * the intent to `fulfilled` in the same Firestore transaction. Concurrent
 * claims (Razorpay webhook vs the client's confirm request) are serialized by
 * the transaction, so at most one caller ever observes `kind: 'created'`; the
 * loser reads back the winner's order via the stored `orderDocId`.
 */
export async function claimPaymentIntentAndCreateOrder(
  razorpayOrderId: string,
  paymentId: string,
  buildOrder: (orderId: string) => OrderDocument,
): Promise<PaymentIntentClaim> {
  const db = getCanteenFirestore();
  const intentRef = db.collection('paymentIntents').doc(razorpayOrderId);

  // Minted outside the transaction because the ORD-#### existence check is a
  // whole-collection query, which Firestore transactions disallow. The minted
  // reference is only ever persisted once by the winning claim transaction.
  const orderId = await mintOrderId();

  return db.runTransaction(async (tx) => {
    const intentSnapshot = await tx.get(intentRef);
    if (!intentSnapshot.exists) {
      throw new PaymentIntentMissingError();
    }
    const intent = intentSnapshot.data() as PaymentIntent | undefined;
    if (!intent) {
      throw new PaymentIntentMissingError();
    }

    if (intent.status === 'fulfilled') {
      if (intent.orderDocId) {
        const orderSnapshot = await tx.get(
          db.collection('orders').doc(intent.orderDocId),
        );
        if (orderSnapshot.exists) {
          return {
            kind: 'existing',
            order: orderSnapshot.data() as OrderDocument,
            orderDocId: intent.orderDocId,
          };
        }
      }
      throw new PaymentIntentFulfilledError();
    }

    if (intent.status === 'failed') {
      throw new PaymentIntentRejectedError();
    }

    const orderRef = db.collection('orders').doc();
    const order = buildOrder(orderId);
    tx.set(orderRef, order);
    tx.update(intentRef, {
      status: 'fulfilled',
      razorpayPaymentId: paymentId,
      orderId,
      orderDocId: orderRef.id,
    });
    return { kind: 'created', order, orderDocId: orderRef.id };
  });
}
