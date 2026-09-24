import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';

import { getRazorpayWebhookSecret } from '../config/env';
import {
  WebhookSignatureError,
  handleRazorpayWebhook,
  verifyRazorpayWebhookSignature,
} from '../services/webhookService';
import { failure, ok } from '../utils/responses';
import { logger } from '../utils/logger';

/**
 * The exact bytes Razorpay signed may live in the captured raw stream, an
 * express-buffered body, or an already-parsed JSON object. Razorpay sends
 * minified JSON, so re-serialising the parsed object reproduces those bytes.
 */
function rawBodyCandidates(req: Request): string[] {
  const candidates: string[] = [];

  const rawBytes = (req as { rawBodyBytes?: string }).rawBodyBytes;
  if (rawBytes) {
    candidates.push(rawBytes);
  }

  const body: unknown = req.body;
  if (Buffer.isBuffer(body)) {
    candidates.push(body.toString('utf8'));
  } else if (typeof body === 'string') {
    candidates.push(body);
  } else if (body && typeof body === 'object') {
    candidates.push(JSON.stringify(body));
  }

  return candidates;
}

/**
 * Razorpay webhook endpoint. Always returns 200 for valid signatures
 * (idempotent by design); invalid signatures get 403.
 */
export async function razorpayWebhookController(
  req: Request,
  res: Response,
): Promise<void> {
  const signature = req.headers['x-razorpay-signature'];
  const candidates = rawBodyCandidates(req);

  for (const rawBody of candidates) {
    try {
      verifyRazorpayWebhookSignature(
        rawBody,
        typeof signature === 'string' ? signature : '',
      );
      await handleRazorpayWebhook(
        rawBody,
        typeof signature === 'string' ? signature : '',
      );
      ok(res, { received: true });
      return;
    } catch (err) {
      if (err instanceof WebhookSignatureError) {
        continue;
      }
      logger.error('[Webhook] Error processing event:', err);
      failure(res, 500, 'INTERNAL', 'Webhook processing failed');
      return;
    }
  }

  const firstBody = candidates[0] ?? '';
  logger.warn(
    `[Webhook] signature-verify fail sig=${signature} bodyHash=${createHash('sha256').update(firstBody).digest('hex').slice(0, 16)} secretLen=${getRazorpayWebhookSecret().length}`,
  );

  failure(res, 403, 'FORBIDDEN', 'Invalid webhook signature');
}
