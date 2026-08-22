import {
  determineRole,
  signIn,
  SIGN_IN_LATENCY_MS,
  validateEmail,
} from './authService';

describe('determineRole', () => {
  it.each([
    'chaitanya@everest.engineering',
    'test@everest.engineering',
    'USER@EVEREST.ENGINEERING',
    'User@Everest.Engineering',
    '  employee@everest.engineering  ',
  ])(
    'treats %s as a user regardless of casing or surrounding spaces',
    (email) => {
      expect(determineRole(email)).toBe('user');
    },
  );

  it.each([
    'chef@gmail.com',
    'Chef@Example.COM',
    'admin@yahoo.com',
    'user@everest.engineering.evil.com',
    'not-an-everest-engineering-user@gmail.com',
  ])('treats %s as a chef for any other valid domain', (email) => {
    expect(determineRole(email)).toBe('chef');
  });
});

describe('validateEmail', () => {
  it.each([
    'chaitanya@everest.engineering',
    'chef@gmail.com',
    'Chef@Example.COM',
    'first.last+tag@sub.domain.io',
    '  padded@example.com  ',
  ])('accepts %s as a validly shaped email', (email) => {
    expect(validateEmail(email)).toBe(true);
  });

  it.each([
    '',
    '   ',
    'chaitanya@',
    '@example.com',
    'hello world',
    'plainaddress',
  ])('rejects %s as not an email', (email) => {
    expect(validateEmail(email)).toBe(false);
  });
});

describe('signIn', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('resolves a user role after the simulated latency', async () => {
    const pending = signIn('chaitanya@everest.engineering', 'any-non-empty');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({ ok: true, role: 'user' });
  });

  it('resolves a chef role for any other valid email', async () => {
    const pending = signIn('Chef@Example.COM', 'any-non-empty');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({ ok: true, role: 'chef' });
  });
});

describe('signIn validation', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('requires an email address when none is given', async () => {
    await expect(signIn('', 'pw')).resolves.toEqual({
      ok: false,
      error: 'emailRequired',
    });
    await expect(signIn('   ', 'pw')).resolves.toEqual({
      ok: false,
      error: 'emailRequired',
    });
  });

  it('requires a password when it is empty or whitespace only', async () => {
    await expect(signIn('chef@gmail.com', '')).resolves.toEqual({
      ok: false,
      error: 'passwordRequired',
    });
    await expect(signIn('chef@gmail.com', '   ')).resolves.toEqual({
      ok: false,
      error: 'passwordRequired',
    });
  });

  it('rejects malformed email shapes with emailInvalid', async () => {
    await expect(signIn('chaitanya@', 'pw')).resolves.toEqual({
      ok: false,
      error: 'emailInvalid',
    });
    await expect(signIn('hello world', 'pw')).resolves.toEqual({
      ok: false,
      error: 'emailInvalid',
    });
  });

  it('trims the email before every check', async () => {
    const pending = signIn('  chef@gmail.com  ', 'pw');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({ ok: true, role: 'chef' });
  });

  it('applies precedence email first, then password, then shape', async () => {
    await expect(signIn('', '')).resolves.toEqual({
      ok: false,
      error: 'emailRequired',
    });
    await expect(signIn('chaitanya@', '')).resolves.toEqual({
      ok: false,
      error: 'passwordRequired',
    });
  });
});
