import { loadEnv } from './env';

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
