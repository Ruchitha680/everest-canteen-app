import { EventEmitter } from 'node:events';

const ticketsEmitter = new EventEmitter();

/**
 * Broadcasts a tickets change to all connected SSE clients. The emitter is
 * intentionally small and fire-and-forget: subscribers fail silently so a
 * slow or dropped client never blocks a ticket report/edit/resolve.
 */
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
