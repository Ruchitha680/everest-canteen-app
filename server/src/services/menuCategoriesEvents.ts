import { EventEmitter } from 'node:events';

const menuCategoriesEmitter = new EventEmitter();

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
