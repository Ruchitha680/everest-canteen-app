import type { Request, Response } from 'express';
import { sanitizePayload } from '../middleware/safeguardResponse';

const SSE_KEEPALIVE_MS = 15_000;

export function writeSseStream(
  req: Request,
  res: Response,
  subscribe: (send: (payload: unknown) => void) => () => void,
): void {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.flushHeaders();

  // SSE events bypass `res.json` (and therefore `safeguardResponse`), so the
  // same sensitive-field scrub is applied here before each event is written.
  // This keeps the streaming endpoints under the same data-leak guard as
  // every JSON API.
  const send = (payload: unknown): boolean => {
    sanitizePayload(payload);
    return res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const unsubscribe = subscribe(send);

  const keepalive = setInterval(() => {
    res.write(':keepalive\n\n');
  }, SSE_KEEPALIVE_MS);

  req.on('close', () => {
    clearInterval(keepalive);
    unsubscribe();
  });
}
