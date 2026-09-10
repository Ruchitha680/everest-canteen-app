import { EventEmitter } from 'node:events';

const ticketsEmitter = new EventEmitter();

export function emitTicketsChange(): void {
  ticketsEmitter.emit('change');
}

export function onTicketsChange(listener: () => void): () => void {
  ticketsEmitter.on('change', listener);
  return () => {
    ticketsEmitter.off('change', listener);
  };
}

export function listenerCount(): number {
  return ticketsEmitter.listenerCount('change');
}
