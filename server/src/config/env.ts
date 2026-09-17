const VALID_NODE_ENVS = ['development', 'production', 'test'] as const;
const DEFAULT_PORT = 3000;
const DEFAULT_NODE_ENV = 'development';

export interface EnvironmentConfig {
  port: number;
  nodeEnv: string;
  everestEmailDomain: string;
  corsOrigins: string[];
}

function parsePort(rawPort: string | undefined): number {
  if (rawPort === undefined || rawPort === '') {
    return DEFAULT_PORT;
  }
  const parsed = Number(rawPort);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    throw new Error(`Invalid environment variable PORT: "${rawPort}"`);
  }
  return parsed;
}

function parseNodeEnv(rawNodeEnv: string | undefined): string {
  if (rawNodeEnv === undefined || rawNodeEnv === '') {
    return DEFAULT_NODE_ENV;
  }
  if (!(VALID_NODE_ENVS as readonly string[]).includes(rawNodeEnv)) {
    throw new Error(
      `Invalid environment variable NODE_ENV: "${rawNodeEnv}" (expected one of: ${VALID_NODE_ENVS.join(', ')})`,
    );
  }
  return rawNodeEnv;
}

function parseEverestEmailDomain(rawDomain: string | undefined): string {
  const value = rawDomain?.trim();
  if (!value) {
    throw new Error(
      'Missing required environment variable EXPO_PUBLIC_USER_DOMAIN',
    );
  }
  return value.toLowerCase();
}

const DEFAULT_CORS_ORIGINS = [
  'http://localhost:8081',
  'http://localhost:8082',
  'http://localhost:8090',
  'http://localhost:19006',
];

function parseCorsOrigins(rawOrigins: string | undefined): string[] {
  if (rawOrigins === undefined || rawOrigins.trim() === '') {
    return DEFAULT_CORS_ORIGINS;
  }
  return rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export function loadEnv(
  env: NodeJS.ProcessEnv = process.env,
): EnvironmentConfig {
  return {
    port: parsePort(env.PORT),
    nodeEnv: parseNodeEnv(env.NODE_ENV),
    everestEmailDomain: parseEverestEmailDomain(env.EXPO_PUBLIC_USER_DOMAIN),
    corsOrigins: parseCorsOrigins(env.CORS_ORIGIN),
  };
}

function requireRazorpayVar(
  rawValue: string | undefined,
  variableName: string,
): string {
  const value = rawValue?.trim();
  if (!value) {
    throw new Error(
      `Missing required environment variable ${variableName}. Inject it via Infisical.`,
    );
  }
  return value;
}

export function getRazorpayKeyId(): string {
  return requireRazorpayVar(process.env.RAZORPAY_KEY_ID, 'RAZORPAY_KEY_ID');
}

export function getRazorpayKeySecret(): string {
  return requireRazorpayVar(
    process.env.RAZORPAY_KEY_SECRET,
    'RAZORPAY_KEY_SECRET',
  );
}

export function getRazorpayWebhookSecret(): string {
  // A dedicated webhook secret is preferred, but falling back to the key
  // secret keeps webhook signature verification working even when the
  // dashboard webhook secret is unset (RAZORPAY_KEY_SECRET is already injected
  // into the api function).
  return process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? getRazorpayKeySecret();
}

export function getChefEmail(): string {
  return requireRazorpayVar(process.env.CHEF_EMAIL, 'CHEF_EMAIL').toLowerCase();
}

export function getFirebaseWebApiKey(): string {
  const value =
    process.env.FIREBASE_WEB_API_KEY?.trim() ||
    process.env.EXPO_FIREBASE_API_KEY?.trim();
  if (!value) {
    throw new Error(
      'Missing required environment variable FIREBASE_WEB_API_KEY ' +
        '(falls back to EXPO_FIREBASE_API_KEY). Inject it via Infisical.',
    );
  }
  return value;
}

export function getLoginPrivateKey(): string {
  const value = process.env.LOGIN_PRIVATE_KEY;
  if (!value) {
    throw new Error(
      'Missing required environment variable LOGIN_PRIVATE_KEY. ' +
        'Inject the RSA private key via Infisical.',
    );
  }
  return value;
}

export interface RateLimitConfig {
  enabled: boolean;
  strictPerMinute: number;
  standardPerMinute: number;
}

export const DEFAULT_RATE_LIMITS = {
  strictPerMinute: 20,
  standardPerMinute: 120,
} as const;

const RATE_LIMIT_DISABLED_VALUES = new Set(['off', 'false', '0']);

export const RATE_LIMIT_WINDOW_SECONDS = 60;

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function getRateLimitConfig(
  env: NodeJS.ProcessEnv = process.env,
): RateLimitConfig {
  const nodeEnv = parseNodeEnv(env.NODE_ENV);
  const rawEnabled = env.RATE_LIMIT_ENABLED?.trim().toLowerCase();
  const enabled =
    rawEnabled !== undefined && rawEnabled !== ''
      ? !RATE_LIMIT_DISABLED_VALUES.has(rawEnabled)
      : nodeEnv === 'production';
  return {
    enabled,
    strictPerMinute: parsePositiveInt(
      env.RATE_LIMIT_STRICT_PER_MINUTE,
      DEFAULT_RATE_LIMITS.strictPerMinute,
    ),
    standardPerMinute: parsePositiveInt(
      env.RATE_LIMIT_STANDARD_PER_MINUTE,
      DEFAULT_RATE_LIMITS.standardPerMinute,
    ),
  };
}
