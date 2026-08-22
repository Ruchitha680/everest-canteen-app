import { loadEnv } from './env';

const ORIGINAL_ENV = { ...process.env };

function withEnv(overrides: Record<string, string | undefined>): void {
  delete process.env.PORT;
  delete process.env.NODE_ENV;
  Object.assign(process.env, overrides);
}

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('loadEnv', () => {
  it('defaults port to 3000 and nodeEnv to development when unset', () => {
    withEnv({});

    expect(loadEnv()).toEqual({ port: 3000, nodeEnv: 'development' });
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
