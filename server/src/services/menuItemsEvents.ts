import { EventEmitter } from 'node:events';

const menuItemsEmitter = new EventEmitter();

/**
 * Broadcasts a menu items change to all connected SSE clients. The emitter
 * is intentionally small and fire-and-forget: subscribers fail silently so a
 * slow or dropped client never blocks a chef's edit.
 */
export function emitMenuItemsChange(): void {
  menuItemsEmitter.emit('change');
}

export function onMenuItemsChange(listener: () => void): () => void {
  menuItemsEmitter.on('change', listener);
  return () => {
    menuItemsEmitter.off('change', listener);
  };
}

export function listenerCount(): number {
  return menuItemsEmitter.listenerCount('change');
}
