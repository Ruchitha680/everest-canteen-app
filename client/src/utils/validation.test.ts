import { validateEverestEmail } from './validation';

describe('validateEverestEmail', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.EXPO_PUBLIC_EVEREST_EMAIL_DOMAIN = 'everest.engineering';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('accepts an address whose surrounding whitespace trims away', () => {
    expect(validateEverestEmail('  alice@everest.engineering  ')).toStrictEqual(
      {
        valid: true,
      },
    );
  });

  it('rejects an empty field with the required key', () => {
    expect(validateEverestEmail('')).toStrictEqual({
      valid: false,
      errorKey: 'errorRequired',
    });
  });

  it('rejects a whitespace-only field with the required key', () => {
    expect(validateEverestEmail('   ')).toStrictEqual({
      valid: false,
      errorKey: 'errorRequired',
    });
  });

  it('rejects a malformed address with the invalidFormat key', () => {
    expect(validateEverestEmail('abc@@x')).toStrictEqual({
      valid: false,
      errorKey: 'errorInvalidFormat',
    });
  });

  it('rejects a foreign domain with the wrongDomain key', () => {
    expect(validateEverestEmail('bob@gmail.com')).toStrictEqual({
      valid: false,
      errorKey: 'errorWrongDomain',
    });
  });

  it('treats the domain part case-insensitively', () => {
    expect(validateEverestEmail('USER@EVEREST.Engineering')).toStrictEqual({
      valid: true,
    });
  });

  it('reads the accepted domain from EXPO_PUBLIC_EVEREST_EMAIL_DOMAIN', () => {
    process.env.EXPO_PUBLIC_EVEREST_EMAIL_DOMAIN = 'test.example';

    expect(validateEverestEmail('bob@test.example')).toStrictEqual({
      valid: true,
    });
    expect(validateEverestEmail('alice@everest.engineering')).toStrictEqual({
      valid: false,
      errorKey: 'errorWrongDomain',
    });
  });

  it('fails closed when no domain is configured', () => {
    delete process.env.EXPO_PUBLIC_EVEREST_EMAIL_DOMAIN;

    expect(validateEverestEmail('alice@everest.engineering')).toStrictEqual({
      valid: false,
      errorKey: 'errorWrongDomain',
    });
  });
});
