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
  return parseIntEnv(rawPort, 'PORT', { min: 1, max: 65535 });
}

function parseIntEnv(
  raw: string,
  variableName: string,
  bounds: { min?: number; max?: number; hint?: string } = {},
): number {
  const parsed = Number(raw);
  const min = bounds.min ?? Number.MIN_SAFE_INTEGER;
  const max = bounds.max ?? Number.MAX_SAFE_INTEGER;
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(
      `Invalid environment variable ${variableName}: "${raw}"` +
        (bounds.hint === undefined ? '' : ` ${bounds.hint}`),
    );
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

/**
 * Converts a configured origin (or origin pattern with `*` subdomain
 * wildcards, e.g. `https://everest-canteen-71e5a--*.web.app`) into an anchored
 * RegExp so preview-channel hosts can be allow-listed.
 */
export function originToRegExp(pattern: string): RegExp {
  const source = pattern
    .split('*')
    .map((segment) => segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('[^/]+');
  return new RegExp(`^${source}$`);
}

export function isOriginAllowed(
  origin: string | undefined,
  corsOrigins: string[],
): boolean {
  if (!origin) {
    return false;
  }
  return corsOrigins.some((pattern) => originToRegExp(pattern).test(origin));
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
  return requireRazorpayVar(
    process.env.RAZORPAY_WEBHOOK_SECRET,
    'RAZORPAY_WEBHOOK_SECRET',
  );
}

export function getChefEmail(): string {
  return requireRazorpayVar(process.env.CHEF_EMAIL, 'CHEF_EMAIL').toLowerCase();
}

export const FIREBASE_WEB_API_KEY_VAR = 'FIREBASE_WEB_API_KEY';
export const LOGIN_PRIVATE_KEY_VAR = 'LOGIN_PRIVATE_KEY';

export function getFirebaseWebApiKey(): string {
  const value =
    process.env[FIREBASE_WEB_API_KEY_VAR]?.trim() ||
    process.env.EXPO_FIREBASE_API_KEY?.trim();
  if (!value) {
    throw new Error(
      `Missing required environment variable ${FIREBASE_WEB_API_KEY_VAR} ` +
        '(falls back to EXPO_FIREBASE_API_KEY). Inject it via Infisical.',
    );
  }
  return value;
}

export function getLoginPrivateKey(): string {
  const value = process.env[LOGIN_PRIVATE_KEY_VAR];
  if (!value) {
    throw new Error(
      `Missing required environment variable ${LOGIN_PRIVATE_KEY_VAR}. ` +
        'Inject the RSA private key via Infisical.',
    );
  }
  return value;
}

export const REFUND_FEATURE_VAR = 'REFUND_FEATURE';

const TRUTHY_FLAG_VALUES = new Set(['on', 'true', '1', 'yes']);

export function refundFeatureEnabled(): boolean {
  const value = process.env[REFUND_FEATURE_VAR]?.trim().toLowerCase() ?? '';
  return TRUTHY_FLAG_VALUES.has(value);
}

const DEFAULT_REFUND_RETRY_MAX_ATTEMPTS = 12;

export function getRefundRetryMaxAttempts(): number {
  const raw = process.env.REFUND_RETRY_MAX_ATTEMPTS?.trim();
  if (!raw) {
    return DEFAULT_REFUND_RETRY_MAX_ATTEMPTS;
  }
  return parseIntEnv(raw, 'REFUND_RETRY_MAX_ATTEMPTS', {
    min: 1,
    hint: '(expected a positive integer)',
  });
}

export function getCloudTasksLocation(): string {
  return process.env.CLOUD_TASKS_LOCATION?.trim() || 'asia-south1';
}

export function getCloudTasksQueue(): string {
  return process.env.CLOUD_TASKS_QUEUE?.trim() || 'auto-cancel-orders';
}

export function getCloudTasksProjectId(): string {
  return (
    process.env.GOOGLE_CLOUD_PROJECT?.trim() ||
    process.env.GCLOUD_PROJECT?.trim() ||
    ''
  );
}
