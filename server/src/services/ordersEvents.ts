import { EventEmitter } from 'node:events';

const ordersEmitter = new EventEmitter();

export interface OrdersChangePayload {
  uid: string;
}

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
