import { isOriginAllowed, loadEnv } from './env';
import {
  getChefEmail,
  getRazorpayKeyId,
  getRazorpayKeySecret,
  getRazorpayWebhookSecret,
  getRefundRetryMaxAttempts,
} from './env';

const ORIGINAL_ENV = { ...process.env };
const VALID_ENV = { EXPO_PUBLIC_USER_DOMAIN: 'everest.engineering' };

function withEnv(overrides: Record<string, string | undefined>): void {
  delete process.env.PORT;
  delete process.env.NODE_ENV;
  delete process.env.EXPO_PUBLIC_USER_DOMAIN;
  Object.assign(process.env, VALID_ENV, overrides);
}

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('loadEnv', () => {
  it('defaults port and nodeEnv while requiring the everest domain', () => {
    withEnv({});

    expect(loadEnv()).toEqual({
      port: 3000,
      nodeEnv: 'development',
      everestEmailDomain: 'everest.engineering',
      corsOrigins: [
        'http://localhost:8081',
        'http://localhost:8082',
        'http://localhost:8090',
        'http://localhost:19006',
      ],
    });
  });

  it('parses a valid PORT value', () => {
    withEnv({ PORT: '8080' });

    expect(loadEnv().port).toBe(8080);
  });

  it('accepts known NODE_ENV values', () => {
    withEnv({ NODE_ENV: 'production' });

    expect(loadEnv().nodeEnv).toBe('production');
  });

  it('fails fast naming the variable when NODE_ENV is invalid', () => {
    withEnv({ NODE_ENV: 'bogus' });

    expect(() => loadEnv()).toThrow(/NODE_ENV/);
  });

  it('fails fast naming the variable when PORT is not a valid port', () => {
    withEnv({ PORT: 'not-a-port' });

    expect(() => loadEnv()).toThrow(/PORT/);
  });
});

describe('CORS origin matching (preview channels)', () => {
  const PRODUCTION_AND_PREVIEW_ORIGINS = [
    'https://everest-canteen-71e5a.web.app',
    'https://everest-canteen-71e5a--*.web.app',
  ];

  it('allows an exact production origin', () => {
    expect(
      isOriginAllowed(
        'https://everest-canteen-71e5a.web.app',
        PRODUCTION_AND_PREVIEW_ORIGINS,
      ),
    ).toBe(true);
  });

  it('allows a Firebase Hosting preview channel origin via wildcard pattern', () => {
    expect(
      isOriginAllowed(
        'https://everest-canteen-71e5a--link-5063738d-kktbgzwe.web.app',
        PRODUCTION_AND_PREVIEW_ORIGINS,
      ),
    ).toBe(true);
  });

  it('allows exact localhost dev origins', () => {
    expect(
      isOriginAllowed('http://localhost:8090', ['http://localhost:8090']),
    ).toBe(true);
  });

  it('rejects unknown origins', () => {
    expect(
      isOriginAllowed('http://evil.example', PRODUCTION_AND_PREVIEW_ORIGINS),
    ).toBe(false);
  });

  it('rejects missing origins', () => {
    expect(isOriginAllowed(undefined, PRODUCTION_AND_PREVIEW_ORIGINS)).toBe(
      false,
    );
  });
});

describe('loadEnv EXPO_PUBLIC_USER_DOMAIN (FR-007)', () => {
  beforeEach(() => {
    delete process.env.EXPO_PUBLIC_USER_DOMAIN;
  });

  it('throws naming the variable when it is missing', () => {
    expect(() => loadEnv()).toThrow(/EXPO_PUBLIC_USER_DOMAIN/);
  });

  it('throws when it is an empty string', () => {
    Object.assign(process.env, { EXPO_PUBLIC_USER_DOMAIN: '' });

    expect(() => loadEnv()).toThrow(/EXPO_PUBLIC_USER_DOMAIN/);
  });

  it('trims and lowercases a valid value', () => {
    Object.assign(process.env, {
      EXPO_PUBLIC_USER_DOMAIN: '  Everest.Engineering  ',
    });

    expect(loadEnv().everestEmailDomain).toBe('everest.engineering');
  });
});

describe('Razorpay credential accessors (008-razorpay-place-order)', () => {
  function clearRazorpayEnv(): void {
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  }

  beforeEach(() => {
    clearRazorpayEnv();
  });

  it('returns the trimmed key id when configured', () => {
    Object.assign(process.env, { RAZORPAY_KEY_ID: '  rzp_test_123  ' });

    expect(getRazorpayKeyId()).toBe('rzp_test_123');
  });

  it('throws naming RAZORPAY_KEY_ID when it is missing or blank', () => {
    expect(() => getRazorpayKeyId()).toThrow(/RAZORPAY_KEY_ID/);

    Object.assign(process.env, { RAZORPAY_KEY_ID: '   ' });
    expect(() => getRazorpayKeyId()).toThrow(/RAZORPAY_KEY_ID/);
  });

  it('returns the key secret when configured', () => {
    Object.assign(process.env, { RAZORPAY_KEY_SECRET: 'secret-1' });

    expect(getRazorpayKeySecret()).toBe('secret-1');
  });

  it('throws naming RAZORPAY_KEY_SECRET when it is missing or blank', () => {
    expect(() => getRazorpayKeySecret()).toThrow(/RAZORPAY_KEY_SECRET/);

    Object.assign(process.env, { RAZORPAY_KEY_SECRET: '' });
    expect(() => getRazorpayKeySecret()).toThrow(/RAZORPAY_KEY_SECRET/);
  });

  it('returns the trimmed webhook secret when configured', () => {
    Object.assign(process.env, {
      RAZORPAY_WEBHOOK_SECRET: '  whsec-1  ',
    });

    expect(getRazorpayWebhookSecret()).toBe('whsec-1');
  });

  it('throws naming RAZORPAY_WEBHOOK_SECRET when it is missing or blank', () => {
    expect(() => getRazorpayWebhookSecret()).toThrow(/RAZORPAY_WEBHOOK_SECRET/);

    Object.assign(process.env, { RAZORPAY_WEBHOOK_SECRET: '   ' });
    expect(() => getRazorpayWebhookSecret()).toThrow(/RAZORPAY_WEBHOOK_SECRET/);
  });

  it('does not fall back to RAZORPAY_KEY_SECRET', () => {
    Object.assign(process.env, { RAZORPAY_KEY_SECRET: 'secret-1' });

    expect(() => getRazorpayWebhookSecret()).toThrow(/RAZORPAY_WEBHOOK_SECRET/);
  });
});

describe('Chef email accessor (009-realtime-order-sync)', () => {
  beforeEach(() => {
    delete process.env.CHEF_EMAIL;
  });

  it('returns the trimmed, lower-cased chef email when configured', () => {
    Object.assign(process.env, { CHEF_EMAIL: '  Ramesh@Gmail.com  ' });

    expect(getChefEmail()).toBe('ramesh@gmail.com');
  });

  it('throws naming CHEF_EMAIL when it is missing', () => {
    expect(() => getChefEmail()).toThrow(/CHEF_EMAIL/);
  });

  it('throws naming CHEF_EMAIL when it is blank', () => {
    Object.assign(process.env, { CHEF_EMAIL: '   ' });

    expect(() => getChefEmail()).toThrow(/CHEF_EMAIL/);
  });
});

describe('getRefundRetryMaxAttempts (016-order-cancellation-refund)', () => {
  beforeEach(() => {
    delete process.env.REFUND_RETRY_MAX_ATTEMPTS;
  });

  it('falls back to 12 when the variable is unset', () => {
    expect(getRefundRetryMaxAttempts()).toBe(12);
  });

  it('falls back to 12 when the variable is blank or whitespace only', () => {
    Object.assign(process.env, { REFUND_RETRY_MAX_ATTEMPTS: '' });
    expect(getRefundRetryMaxAttempts()).toBe(12);

    Object.assign(process.env, { REFUND_RETRY_MAX_ATTEMPTS: '   ' });
    expect(getRefundRetryMaxAttempts()).toBe(12);
  });

  it('returns a trimmed positive integer', () => {
    Object.assign(process.env, { REFUND_RETRY_MAX_ATTEMPTS: '  5  ' });

    expect(getRefundRetryMaxAttempts()).toBe(5);
  });

  it('allows a single attempt', () => {
    Object.assign(process.env, { REFUND_RETRY_MAX_ATTEMPTS: '1' });

    expect(getRefundRetryMaxAttempts()).toBe(1);
  });

  it('throws naming the variable when it is not an integer', () => {
    Object.assign(process.env, { REFUND_RETRY_MAX_ATTEMPTS: 'many' });

    expect(() => getRefundRetryMaxAttempts()).toThrow(
      /Invalid environment variable REFUND_RETRY_MAX_ATTEMPTS: "many"/,
    );
  });

  it('throws naming the variable when it is zero or negative', () => {
    Object.assign(process.env, { REFUND_RETRY_MAX_ATTEMPTS: '0' });
    expect(() => getRefundRetryMaxAttempts()).toThrow(
      /REFUND_RETRY_MAX_ATTEMPTS: "0" \(expected a positive integer\)/,
    );

    Object.assign(process.env, { REFUND_RETRY_MAX_ATTEMPTS: '-3' });
    expect(() => getRefundRetryMaxAttempts()).toThrow(
      /REFUND_RETRY_MAX_ATTEMPTS: "-3" \(expected a positive integer\)/,
    );
  });

  it('throws when it is a fractional number', () => {
    Object.assign(process.env, { REFUND_RETRY_MAX_ATTEMPTS: '2.5' });

    expect(() => getRefundRetryMaxAttempts()).toThrow(
      /REFUND_RETRY_MAX_ATTEMPTS: "2.5"/,
    );
  });
});
