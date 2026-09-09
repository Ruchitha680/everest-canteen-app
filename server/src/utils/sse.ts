import type { Request, Response } from 'express';

const SSE_KEEPALIVE_MS = 15_000;

/**
 * Initializes a long-lived Server-Sent Events response. Writes streaming
 * headers, subscribes `listener` via `subscribe`, and sends a `:keepalive`
 * comment every 15 s so proxies/firewalls never close the idle connection.
 * Cleans up both the keepalive timer and the subscription on client close.
 *
 * Each pushed event must be written via the returned `send` function, which
 * serializes a payload as `data: <json>\n\n`.
 */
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

  const send = (payload: unknown): boolean =>
    res.write(`data: ${JSON.stringify(payload)}\n\n`);

  const unsubscribe = subscribe(send);

  const keepalive = setInterval(() => {
    res.write(':keepalive\n\n');
  }, SSE_KEEPALIVE_MS);

  req.on('close', () => {
    clearInterval(keepalive);
    unsubscribe();
  });
}
