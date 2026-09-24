import express, { type Express, type Request } from 'express';
import request from 'supertest';
import { razorpayWebhookController } from './webhookController';
import {
  WebhookSignatureError,
  handleRazorpayWebhook,
  verifyRazorpayWebhookSignature,
} from '../services/webhookService';

jest.mock('../config/env', () => ({
  getRazorpayWebhookSecret: () => mockGetRazorpayWebhookSecret(),
}));
jest.mock('../services/webhookService', () => ({
  ...jest.requireActual('../services/webhookService'),
  handleRazorpayWebhook: jest.fn(),
  verifyRazorpayWebhookSignature: jest.fn(),
}));

const mockGetRazorpayWebhookSecret = jest.fn();
const mockVerify = jest.mocked(verifyRazorpayWebhookSignature);
const mockHandle = jest.mocked(handleRazorpayWebhook);

const SIGNATURE = 'sha256=correctsig';

function buildApp(configure: (req: Request) => void): Express {
  const app = express();
  app.use((req, _res, next) => {
    configure(req);
    next();
  });
  app.post('/webhook', razorpayWebhookController);
  return app;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGetRazorpayWebhookSecret.mockReturnValue('webhook_secret_test');
  mockVerify.mockReturnValue('webhook_secret_test');
  mockHandle.mockResolvedValue(undefined);
});

describe('razorpayWebhookController', () => {
  it('processes a parsed JSON object body', async () => {
    const body = { event: 'payment.failed' };
    const app = buildApp((req) => {
      req.body = body;
    });

    const res = await request(app)
      .post('/webhook')
      .set('x-razorpay-signature', SIGNATURE);

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ received: true });
    expect(mockVerify).toHaveBeenCalledWith(JSON.stringify(body), SIGNATURE);
    expect(mockHandle).toHaveBeenCalledWith(JSON.stringify(body), SIGNATURE);
  });

  it('processes a Buffer body by decoding it to utf8', async () => {
    const raw = JSON.stringify({ event: 'payment.captured' });
    const app = buildApp((req) => {
      req.body = Buffer.from(raw);
    });

    const res = await request(app)
      .post('/webhook')
      .set('x-razorpay-signature', SIGNATURE);

    expect(res.status).toBe(200);
    expect(mockVerify).toHaveBeenCalledWith(raw, SIGNATURE);
  });

  it('processes a string body verbatim', async () => {
    const raw = '{"event":"payment.failed"}';
    const app = buildApp((req) => {
      req.body = raw;
    });

    const res = await request(app)
      .post('/webhook')
      .set('x-razorpay-signature', SIGNATURE);

    expect(res.status).toBe(200);
    expect(mockVerify).toHaveBeenCalledWith(raw, SIGNATURE);
  });

  it('prefers the captured raw body bytes when present', async () => {
    const app = buildApp((req) => {
      (req as { rawBodyBytes?: string }).rawBodyBytes = 'captured-raw';
      req.body = Buffer.from('ignored');
    });

    const res = await request(app)
      .post('/webhook')
      .set('x-razorpay-signature', SIGNATURE);

    expect(res.status).toBe(200);
    expect(mockVerify).toHaveBeenCalledWith('captured-raw', SIGNATURE);
    expect(mockHandle).toHaveBeenCalledWith('captured-raw', SIGNATURE);
  });

  it('falls through to the next candidate when the first signature fails', async () => {
    const raw = JSON.stringify({ event: 'payment.captured' });
    mockVerify
      .mockImplementationOnce(() => {
        throw new WebhookSignatureError();
      })
      .mockReturnValueOnce('webhook_secret_test');
    const app = buildApp((req) => {
      (req as { rawBodyBytes?: string }).rawBodyBytes = 'tampered-raw';
      req.body = Buffer.from(raw);
    });

    const res = await request(app)
      .post('/webhook')
      .set('x-razorpay-signature', SIGNATURE);

    expect(res.status).toBe(200);
    expect(mockVerify).toHaveBeenNthCalledWith(1, 'tampered-raw', SIGNATURE);
    expect(mockVerify).toHaveBeenNthCalledWith(2, raw, SIGNATURE);
    expect(mockHandle).toHaveBeenCalledWith(raw, SIGNATURE);
  });

  it('rejects with 403 when no candidate signature verifies', async () => {
    mockVerify.mockImplementation(() => {
      throw new WebhookSignatureError();
    });
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const app = buildApp((req) => {
      req.body = { event: 'payment.failed' };
    });

    const res = await request(app)
      .post('/webhook')
      .set('x-razorpay-signature', 'sha256=bad');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(mockHandle).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('signature-verify fail'),
    );
    warn.mockRestore();
  });

  it('maps processing failures to 500 after a valid signature', async () => {
    mockHandle.mockRejectedValue(new Error('downstream boom'));
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const app = buildApp((req) => {
      req.body = { event: 'payment.failed' };
    });

    const res = await request(app)
      .post('/webhook')
      .set('x-razorpay-signature', SIGNATURE);

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
    expect(consoleError).toHaveBeenCalledWith(
      '[Webhook] Error processing event:',
      expect.any(Error),
    );
    consoleError.mockRestore();
  });

  it('responds without touching handle when the request has no candidates', async () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const app = buildApp((req) => {
      (req as { body?: unknown }).body = undefined;
    });

    const res = await request(app)
      .post('/webhook')
      .set('x-razorpay-signature', SIGNATURE);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(mockHandle).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
