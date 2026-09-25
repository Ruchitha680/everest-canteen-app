import express, { type Express } from 'express';
import { EventEmitter } from 'node:events';
import http from 'node:http';
import { writeSseStream } from './sse';

function buildApp(): Express {
  const app = express();
  app.get('/stream', (req, res) => {
    writeSseStream(req, res, (send) => {
      send({
        tickets: [
          {
            ticketId: 'TKT-1',
            title: 'Lights',
            createdAt: '2026-08-24T03:00:00.000Z',
          },
          {
            ticketId: 'TKT-2',
            title: 'Fan',
            notificationTokens: [{ kind: 'web', token: 'push-token' }],
            secret: 'hidden',
          },
        ],
        user: { uid: 'u1', password: 'hidden', tempPassword: 'hidden' },
        token: 'registration-session-token',
      });
      return () => undefined;
    });
  });
  return app;
}

describe('writeSseStream', () => {
  let server: http.Server;

  beforeEach(async () => {
    server = buildApp().listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
  });

  afterEach(async () => {
    server?.closeAllConnections();
    if (server?.listening) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  function getPort(): number {
    return (server.address() as import('net').AddressInfo).port;
  }

  it('scrubs sensitive fields from streamed events and keeps clean ones', async () => {
    const chunks = await new Promise<Buffer[]>((resolve) => {
      const received: Buffer[] = [];
      let buffer = '';
      const req = http.request(
        `http://127.0.0.1:${getPort()}/stream`,
        { method: 'GET' },
        (res) => {
          res.on('data', (chunk: Buffer) => {
            buffer += chunk.toString();
            received.push(chunk);
            if (buffer.includes('\n\n')) {
              req.destroy();
              resolve(received);
            }
          });
        },
      );
      req.on('error', () => undefined);
      req.end();
    });

    const body = Buffer.concat(chunks).toString('utf8');
    const dataLine = body.split('\n').find((line) => line.startsWith('data: '));
    expect(dataLine).toBeDefined();

    const payload = JSON.parse((dataLine as string).slice(6)) as Record<
      string,
      unknown
    >;
    expect(payload).toEqual({
      tickets: [
        {
          ticketId: 'TKT-1',
          title: 'Lights',
          createdAt: '2026-08-24T03:00:00.000Z',
        },
        { ticketId: 'TKT-2', title: 'Fan' },
      ],
      user: { uid: 'u1' },
      token: 'registration-session-token',
    });
  });

  it('writes keepalive pings and tears down when the client disconnects', () => {
    jest.useFakeTimers();
    try {
      const req = new EventEmitter();
      const unsubscribe = jest.fn();
      const res = {
        writeHead: jest.fn(),
        flushHeaders: jest.fn(),
        write: jest.fn().mockReturnValue(true),
      };
      const subscribe = jest.fn(
        (_send: (payload: unknown) => void) => unsubscribe,
      );

      writeSseStream(req as never, res as never, subscribe);

      const send = subscribe.mock.calls[0]![0] as (payload: unknown) => void;
      send({ ok: true, password: 'hidden' });
      expect(res.write).toHaveBeenLastCalledWith('data: {"ok":true}\n\n');

      jest.advanceTimersByTime(15_000);
      expect(res.write).toHaveBeenCalledWith(':keepalive\n\n');

      req.emit('close');
      expect(unsubscribe).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });
});
