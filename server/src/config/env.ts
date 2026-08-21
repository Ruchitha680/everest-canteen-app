const VALID_NODE_ENVS = ['development', 'production', 'test'] as const;
const DEFAULT_PORT = 3000;
const DEFAULT_NODE_ENV = 'development';

export interface EnvironmentConfig {
  port: number;
  nodeEnv: string;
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

export function loadEnv(
  env: NodeJS.ProcessEnv = process.env,
): EnvironmentConfig {
  return {
    port: parsePort(env.PORT),
    nodeEnv: parseNodeEnv(env.NODE_ENV),
  };
}
