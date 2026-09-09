import { EventEmitter } from 'node:events';

const ordersEmitter = new EventEmitter();

export interface OrdersChangePayload {
  /** The order owner's uid; drives per-user filtering on the user stream. */
  uid: string;
}

/**
 * Broadcasts an orders change to all connected SSE clients. Carries the
 * affected order owner's uid so the user-order stream can re-read only the
 * matching user's list, while the kitchen stream (chef-only, pending queue)
 * ignores the payload and re-reads its own view. Fire-and-forget: a slow or
 * dropped client never blocks the ordering/completing flow.
 */
export function emitOrdersChange(payload: OrdersChangePayload): void {
  ordersEmitter.emit('change', payload);
}

export function onOrdersChange(
  listener: (payload: OrdersChangePayload) => void,
): () => void {
  ordersEmitter.on('change', listener);
  return () => {
    ordersEmitter.off('change', listener);
  };
}

export function listenerCount(): number {
  return ordersEmitter.listenerCount('change');
}
