import { EventEmitter } from 'node:events';

import type { CanteenStatus } from '../types/menu';

const canteenStatusEmitter = new EventEmitter();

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
