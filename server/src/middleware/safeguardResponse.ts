import type { NextFunction, Request, Response } from 'express';

const SENSITIVE_FIELDS = new Set<string>([
  'notificationTokens',
  'fcmTokens',
  'notificationsEnabled',
  'password',
  'passwordHash',
  'passwordSalt',
  'tempPassword',
  'accessToken',
  'refreshToken',
  'refreshTokenSecret',
  'idToken',
  'apiKey',
  'apiSecret',
  'secret',
]);

const RESPONSE_GUARDED: unique symbol = Symbol('safeguardResponseGuarded');

type GuardedResponse = Response & { [RESPONSE_GUARDED]?: boolean };

function sanitize(value: unknown, seen: Set<unknown>): void {
  if (value === null || typeof value !== 'object') {
    return;
  }
  if (seen.has(value)) {
    return;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    for (const item of value) {
      sanitize(item, seen);
    }
    return;
  }

  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (SENSITIVE_FIELDS.has(key)) {
      delete record[key];
    } else {
      sanitize(record[key], seen);
    }
  }
}

/**
 * Strips sensitive fields from a payload in place (recursively, including
 * arrays). Shared by the `safeguardResponse` `res.json` wrapper and the SSE
 * stream writer (`writeSseStream`) so streaming and JSON responses get the
 * same data-leak guarantee.
 */
export function sanitizePayload(payload: unknown): void {
  sanitize(payload, new Set());
}

export function safeguardResponse(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  const guarded = res as GuardedResponse;
  if (typeof res.json !== 'function' || guarded[RESPONSE_GUARDED]) {
    next();
    return;
  }
  guarded[RESPONSE_GUARDED] = true;

  const originalJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    sanitize(body, new Set());
    return originalJson(body);
  }) as typeof res.json;

  next();
}
