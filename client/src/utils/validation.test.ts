import { validateChefOrEverestEmail, validateEverestEmail } from './validation';

describe('validateEverestEmail', () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
  });

  afterEach(() => {
    delete process.env.EXPO_PUBLIC_USER_DOMAIN;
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

  it('rejects a capitalised domain when lowercase is required', () => {
    expect(
      validateEverestEmail('USER@EVEREST.Engineering', {
        requireLowercaseDomain: true,
      }),
    ).toStrictEqual({
      valid: false,
      errorKey: 'errorDomainCase',
    });
  });

  it('allows a capitalised local part when lowercase is required', () => {
    expect(
      validateEverestEmail('USER@everest.engineering', {
        requireLowercaseDomain: true,
      }),
    ).toStrictEqual({ valid: true });
  });

  it('rejects a capitalised foreign domain as the wrong domain', () => {
    expect(
      validateEverestEmail('USER@EVEREST.com', {
        requireLowercaseDomain: true,
      }),
    ).toStrictEqual({
      valid: false,
      errorKey: 'errorWrongDomain',
    });
  });

  it('reads the accepted domain from EXPO_PUBLIC_USER_DOMAIN', () => {
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'test.example';

    expect(validateEverestEmail('bob@test.example')).toStrictEqual({
      valid: true,
    });
    expect(validateEverestEmail('alice@everest.engineering')).toStrictEqual({
      valid: false,
      errorKey: 'errorWrongDomain',
    });
  });

  it('fails closed when no domain is configured', () => {
    delete process.env.EXPO_PUBLIC_USER_DOMAIN;

    expect(validateEverestEmail('alice@everest.engineering')).toStrictEqual({
      valid: false,
      errorKey: 'errorWrongDomain',
    });
  });
});

describe('validateChefOrEverestEmail', () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
    process.env.EXPO_PUBLIC_CHEF_EMAIL = 'chef.user@example.com';
  });

  afterEach(() => {
    delete process.env.EXPO_PUBLIC_USER_DOMAIN;
    delete process.env.EXPO_PUBLIC_CHEF_EMAIL;
  });

  it('accepts an everest.engineering email', () => {
    expect(
      validateChefOrEverestEmail('alice@everest.engineering'),
    ).toStrictEqual({ valid: true });
  });

  it('accepts the configured chef email', () => {
    expect(validateChefOrEverestEmail('chef.user@example.com')).toStrictEqual({
      valid: true,
    });
  });

  it('matches the chef email case-insensitively and trims whitespace', () => {
    expect(
      validateChefOrEverestEmail('  CHEF.USER@Example.COM  '),
    ).toStrictEqual({ valid: true });
  });

  it('rejects an empty field with the required key', () => {
    expect(validateChefOrEverestEmail('')).toStrictEqual({
      valid: false,
      errorKey: 'errorRequired',
    });
  });

  it('rejects a malformed address with the invalidFormat key', () => {
    expect(validateChefOrEverestEmail('abc@@x')).toStrictEqual({
      valid: false,
      errorKey: 'errorInvalidFormat',
    });
  });

  it('rejects a foreign domain that is not the chef email', () => {
    expect(validateChefOrEverestEmail('bob@gmail.com')).toStrictEqual({
      valid: false,
      errorKey: 'errorWrongDomain',
    });
  });

  it('rejects the chef email when none is configured', () => {
    delete process.env.EXPO_PUBLIC_CHEF_EMAIL;

    expect(validateChefOrEverestEmail('chef.user@example.com')).toStrictEqual({
      valid: false,
      errorKey: 'errorWrongDomain',
    });
  });
});
