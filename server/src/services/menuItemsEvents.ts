import { EventEmitter } from 'node:events';

const menuItemsEmitter = new EventEmitter();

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
