import { EventEmitter } from 'node:events';

import type { CanteenStatus } from '../types/menu';

const canteenStatusEmitter = new EventEmitter();

/**
 * Broadcasts a canteen status change to all connected SSE clients. The
 * emitter is intentionally small and fire-and-forget: subscribers fail
 * silently so a slow or dropped client never blocks the chef's toggle.
 */
export function emitCanteenStatusChange(status: CanteenStatus): void {
  canteenStatusEmitter.emit('status', status);
}

export function onCanteenStatusChange(
  listener: (status: CanteenStatus) => void,
): () => void {
  canteenStatusEmitter.on('status', listener);
  return () => {
    canteenStatusEmitter.off('status', listener);
  };
}

export function listenerCount(): number {
  return canteenStatusEmitter.listenerCount('status');
}
