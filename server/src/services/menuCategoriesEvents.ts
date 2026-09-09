import { EventEmitter } from 'node:events';

const menuCategoriesEmitter = new EventEmitter();

/**
 * Broadcasts a menu categories change to all connected SSE clients. The
 * emitter is intentionally small and fire-and-forget: subscribers fail
 * silently so a slow or dropped client never blocks a chef's edit.
 */
export function emitMenuCategoriesChange(): void {
  menuCategoriesEmitter.emit('change');
}

export function onMenuCategoriesChange(listener: () => void): () => void {
  menuCategoriesEmitter.on('change', listener);
  return () => {
    menuCategoriesEmitter.off('change', listener);
  };
}

export function listenerCount(): number {
  return menuCategoriesEmitter.listenerCount('change');
}
