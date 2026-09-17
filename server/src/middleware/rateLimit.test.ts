import express, { type Express } from 'express';
import request from 'supertest';

import { getRateLimitConfig, RATE_LIMIT_WINDOW_SECONDS } from '../config/env';
import {
  isRateLimitExemptPath,
  isStrictTierPath,
  rateLimit,
  __resetRateLimitBuckets,
} from './rateLimit';

const RATE_LIMIT_ENV_KEYS = [
  'NODE_ENV',
  'RATE_LIMIT_ENABLED',
  'RATE_LIMIT_STRICT_PER_MINUTE',
  'RATE_LIMIT_STANDARD_PER_MINUTE',
] as const;

function clearRateLimitEnv(): void {
  for (const key of RATE_LIMIT_ENV_KEYS) {
    delete process.env[key];
  }
}

function enableRateLimits(overrides: Record<string, string> = {}): void {
  clearRateLimitEnv();
  process.env.RATE_LIMIT_ENABLED = 'on';
  process.env.RATE_LIMIT_STANDARD_PER_MINUTE = '2';
  process.env.RATE_LIMIT_STRICT_PER_MINUTE = '1';
  for (const [key, value] of Object.entries(overrides)) {
    process.env[key] = value;
  }
}

function buildApp(): Express {
  const app = express();
  app.use('/standard', rateLimit('standard'));
  app.get('/standard', (_req, res) => res.status(200).json({ ok: true }));
  app.use('/strict', rateLimit('strict'));
  app.get('/strict', (_req, res) => res.status(200).json({ ok: true }));
  app.get('/exempt', rateLimit('standard', { skip: () => true }), (_req, res) =>
    res.status(200).json({ ok: true }),
  );
  return app;
}

describe('getRateLimitConfig', () => {
  afterEach(() => {
    clearRateLimitEnv();
  });

  it('is disabled by default outside production', () => {
    clearRateLimitEnv();

    expect(getRateLimitConfig()).toEqual({
      enabled: false,
      strictPerMinute: 20,
      standardPerMinute: 120,
    });
  });

  it('is enabled by default in production', () => {
    clearRateLimitEnv();
    process.env.NODE_ENV = 'production';

    const config = getRateLimitConfig();

    expect(config.enabled).toBe(true);
    expect(config.strictPerMinute).toBe(20);
    expect(config.standardPerMinute).toBe(120);
  });

  it('honors explicit RATE_LIMIT_ENABLED off', () => {
    clearRateLimitEnv();
    process.env.NODE_ENV = 'production';
    process.env.RATE_LIMIT_ENABLED = 'off';

    expect(getRateLimitConfig().enabled).toBe(false);
  });

  it('falls back to defaults for empty or invalid limits', () => {
    clearRateLimitEnv();
    process.env.NODE_ENV = 'production';
    process.env.RATE_LIMIT_STRICT_PER_MINUTE = '0';
    process.env.RATE_LIMIT_STANDARD_PER_MINUTE = 'abc';

    const config = getRateLimitConfig();

    expect(config.strictPerMinute).toBe(20);
    expect(config.standardPerMinute).toBe(120);
  });
});

describe('rateLimit', () => {
  const app = buildApp();

  beforeEach(() => {
    enableRateLimits();
    __resetRateLimitBuckets();
  });

  afterEach(() => {
    clearRateLimitEnv();
    __resetRateLimitBuckets();
  });

  it('allows requests up to the standard budget and then returns 429', async () => {
    const first = await request(app).get('/standard');
    const second = await request(app).get('/standard');
    const limited = await request(app).get('/standard');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({
      error: { code: 'RATE_LIMITED', message: expect.any(String) },
    });
    expect(limited.body.error.code).toBe('RATE_LIMITED');
  });

  it('applies the strict and standard budgets independently', async () => {
    await request(app).get('/strict');
    const strictLimited = await request(app).get('/strict');
    const standardFree = await request(app).get('/standard');

    expect(strictLimited.status).toBe(429);
    expect(standardFree.status).toBe(200);
  });

  it('does not throttle when the limiter is disabled', async () => {
    clearRateLimitEnv();
    __resetRateLimitBuckets();

    for (let index = 0; index < 5; index += 1) {
      const res = await request(app).get('/standard');
      expect(res.status).toBe(200);
    }
  });

  it('does not throttle requests opted out via skip', async () => {
    const first = await request(app).get('/exempt');
    const second = await request(app).get('/exempt');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
  });

  it('resets the window after RATE_LIMIT_WINDOW_SECONDS elapse', async () => {
    enableRateLimits({ RATE_LIMIT_STANDARD_PER_MINUTE: '1' });
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2023-11-14T00:00:00Z'));
    __resetRateLimitBuckets();

    expect((await request(app).get('/standard')).status).toBe(200);
    expect((await request(app).get('/standard')).status).toBe(429);

    jest.advanceTimersByTime((RATE_LIMIT_WINDOW_SECONDS + 1) * 1000);

    expect((await request(app).get('/standard')).status).toBe(200);
  });
});

describe('rate-limit route classification', () => {
  it.each([
    ['/api/v1/webhooks/razorpay', true],
    ['/api/v1/menu/items/stream', true],
    ['/api/v1/orders/stream', true],
    ['/api/v1/menu/items', false],
    ['/api/v1/canteen/status', false],
  ])('%s exempt = %s', (path, expected) => {
    expect(isRateLimitExemptPath(path)).toBe(expected);
  });

  it.each([
    ['/api/v1/users/exists', true],
    ['/api/v1/auth/registration-status', true],
    ['/api/v1/auth/registration-session', true],
    ['/api/v1/auth/password-reset-invalidate', true],
    ['/api/v1/auth/login', true],
    ['/api/v1/orders', false],
    ['/api/v1/menu/items', false],
  ])('%s strict tier = %s', (path, expected) => {
    expect(isStrictTierPath(path)).toBe(expected);
  });
});
