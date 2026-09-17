import type { NextFunction, Request, Response } from 'express';

import { getRateLimitConfig } from '../config/env';
import { failure } from '../utils/responses';

export type RateLimitTier = 'strict' | 'standard';

export interface RateLimitOptions {
  skip?: (req: Request) => boolean;
}

interface Bucket {
  timestamps: number[];
}

const WINDOW_MS = 60_000;
const MAX_BUCKETS = 10_000;

const buckets = new Map<string, Bucket>();

export function __resetRateLimitBuckets(): void {
  buckets.clear();
}

function clientKey(req: Request): string {
  return req.ip ?? req.socket?.remoteAddress ?? 'unknown';
}

function isWithinWindow(timestamp: number, now: number): boolean {
  return now - timestamp < WINDOW_MS;
}

function pruneBuckets(now: number): void {
  if (buckets.size <= MAX_BUCKETS) {
    return;
  }
  for (const [key, bucket] of buckets) {
    const alive = bucket.timestamps.filter((timestamp) =>
      isWithinWindow(timestamp, now),
    );
    if (alive.length === 0) {
      buckets.delete(key);
    } else {
      bucket.timestamps = alive;
    }
  }
}

export function rateLimit(
  tier: RateLimitTier,
  options: RateLimitOptions = {},
): (req: Request, res: Response, next: NextFunction) => void {
  return function rateLimitMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const config = getRateLimitConfig();
    if (!config.enabled) {
      next();
      return;
    }
    if (options.skip?.(req)) {
      next();
      return;
    }

    const limitPerMinute =
      tier === 'strict' ? config.strictPerMinute : config.standardPerMinute;
    const now = Date.now();
    const key = `${tier}:${clientKey(req)}`;

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { timestamps: [] };
      buckets.set(key, bucket);
    }
    bucket.timestamps = bucket.timestamps.filter((timestamp) =>
      isWithinWindow(timestamp, now),
    );

    if (bucket.timestamps.length >= limitPerMinute) {
      failure(
        res,
        429,
        'RATE_LIMITED',
        'Too many requests. Please try again shortly.',
      );
      return;
    }

    bucket.timestamps.push(now);
    pruneBuckets(now);
    next();
  };
}

export function isRateLimitExemptPath(path: string): boolean {
  return path === '/api/v1/webhooks/razorpay' || path.endsWith('/stream');
}

const STRICT_TIER_PREFIXES = [
  '/api/v1/auth/registration-status',
  '/api/v1/auth/registration-session',
  '/api/v1/auth/password-reset-invalidate',
  '/api/v1/auth/login',
  '/api/v1/users/exists',
];

export function isStrictTierPath(path: string): boolean {
  return STRICT_TIER_PREFIXES.some((prefix) => path.startsWith(prefix));
}
