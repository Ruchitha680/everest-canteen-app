import type { Request, Response } from 'express';

import { failure, ok } from '../utils/responses';
import {
  WebhookSignatureError,
  handleRazorpayWebhook,
} from '../services/webhookService';

/**
 * Razorpay webhook endpoint. Body is consumed as raw text (see app.ts which
 * mounts express.raw BEFORE express.json for this path) so the HMAC signature
 * can be verified over the exact bytes Razorpay sent. Always returns 200 for
 * valid signatures (idempotent by design); invalid signatures get 403.
 */
export function razorpayWebhookController(req: Request, res: Response): void {
  const signature = req.headers['x-razorpay-signature'];

  const body = req.body as unknown;
  const rawBody = Buffer.isBuffer(body)
    ? body.toString('utf8')
    : typeof body === 'string'
      ? body
      : '';

  handleRazorpayWebhook(rawBody, typeof signature === 'string' ? signature : '')
    .then(() => ok(res, { received: true }))
    .catch((err: unknown) => {
      if (err instanceof WebhookSignatureError) {
        failure(res, 403, 'FORBIDDEN', 'Invalid webhook signature');
        return;
      }
      console.error('[Webhook] Error processing event:', err);
      failure(res, 500, 'INTERNAL', 'Webhook processing failed');
    });
}
