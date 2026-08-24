import {
  isUserEmail,
  matchesChefCredentials,
  signIn,
  SIGN_IN_LATENCY_MS,
  validateEmail,
} from './authService';

const CHEF_EMAIL = 'ramesh@gmail.com';
const CHEF_PASSWORD = '31@aug26';
const USER_DOMAIN = '@everest.engineering';

const mockFirebaseSignIn = jest.fn();
const mockGetFirebaseAuth = jest.fn();

jest.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: (...args: unknown[]) =>
    mockFirebaseSignIn(...args),
}));
jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: (...args: unknown[]) => mockGetFirebaseAuth(...args),
}));

beforeEach(() => {
  process.env.EXPO_PUBLIC_CHEF_EMAIL = CHEF_EMAIL;
  process.env.EXPO_PUBLIC_CHEF_PASSWORD = CHEF_PASSWORD;
  process.env.EXPO_PUBLIC_USER_DOMAIN = USER_DOMAIN;
  mockFirebaseSignIn.mockReset();
  mockFirebaseSignIn.mockRejectedValue(new Error('auth/invalid-credential'));
  mockGetFirebaseAuth.mockReset();
  mockGetFirebaseAuth.mockReturnValue({});
});

afterEach(() => {
  delete process.env.EXPO_PUBLIC_CHEF_EMAIL;
  delete process.env.EXPO_PUBLIC_CHEF_PASSWORD;
  delete process.env.EXPO_PUBLIC_USER_DOMAIN;
});

describe('matchesChefCredentials', () => {
  it('accepts the exact configured chef credentials', () => {
    expect(matchesChefCredentials(CHEF_EMAIL, CHEF_PASSWORD)).toBe(true);
  });

  it('matches the chef email case-insensitively and ignores surrounding spaces', () => {
    expect(
      matchesChefCredentials('  RAMESH@Gmail.com ', ` ${CHEF_PASSWORD} `),
    ).toBe(true);
  });

  it('rejects a wrong or differently-cased password', () => {
    expect(matchesChefCredentials(CHEF_EMAIL, 'wrong-pass')).toBe(false);
    expect(matchesChefCredentials(CHEF_EMAIL, '31@AUG26')).toBe(false);
  });

  it('rejects everything when no chef credentials are configured', () => {
    delete process.env.EXPO_PUBLIC_CHEF_EMAIL;
    delete process.env.EXPO_PUBLIC_CHEF_PASSWORD;

    expect(matchesChefCredentials(CHEF_EMAIL, CHEF_PASSWORD)).toBe(false);
  });
});

describe('isUserEmail', () => {
  it.each([
    'chaitanya@everest.engineering',
    'USER@EVEREST.ENGINEERING',
    'User@Everest.Engineering',
    '  employee@everest.engineering  ',
  ])(
    'treats %s as a user regardless of casing or surrounding spaces',
    (email) => {
      expect(isUserEmail(email)).toBe(true);
    },
  );

  it.each([
    'chef@gmail.com',
    'admin@yahoo.com',
    'user@everest.engineering.evil.com',
    'not-an-everest-engineering-user@gmail.com',
  ])('does not treat %s as a user domain email', (email) => {
    expect(isUserEmail(email)).toBe(false);
  });

  it('honours a configured user domain override', () => {
    process.env.EXPO_PUBLIC_USER_DOMAIN = '@Example.ORG';

    expect(isUserEmail('staff@example.org')).toBe(true);
    expect(isUserEmail('staff@everest.engineering')).toBe(false);
  });
});

describe('validateEmail', () => {
  it.each([
    'chaitanya@everest.engineering',
    'ramesh@gmail.com',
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

  it('lets the configured chef in with their exact credentials', async () => {
    const pending = signIn(CHEF_EMAIL, CHEF_PASSWORD);

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({ ok: true, role: 'chef' });
  });

  it('signs a registered user in with the correct email and password', async () => {
    mockFirebaseSignIn.mockResolvedValueOnce({
      user: { uid: 'uid-real-1' },
    });

    const pending = signIn('Chaitanya@Everest.engineering', 'test@123');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({ ok: true, role: 'user' });
    expect(mockFirebaseSignIn).toHaveBeenCalledWith(
      {},
      'chaitanya@everest.engineering',
      'test@123',
    );
  });

  it('rejects a wrong password with invalidCredentials', async () => {
    mockFirebaseSignIn.mockRejectedValueOnce(
      new Error('auth/invalid-credential'),
    );

    const pending = signIn('chaitanya@everest.engineering', 'wrong-pass');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
  });

  it('rejects an unknown everest email with invalidCredentials', async () => {
    mockFirebaseSignIn.mockRejectedValueOnce(new Error('auth/user-not-found'));

    const pending = signIn('nobody@everest.engineering', 'some-pass');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
  });

  it('asks a user for a password before contacting Firebase when it is blank', async () => {
    const pending = signIn('Chaitanya@EVEREST.engineering', '');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'passwordRequired',
    });
    expect(mockFirebaseSignIn).not.toHaveBeenCalled();
  });

  it('rejects the chef email when the password does not match exactly', async () => {
    const pending = signIn(CHEF_EMAIL, '28@ug31');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
  });

  it('answers non-chef, non-org emails with organizationOnly', async () => {
    for (const email of [
      'someone@gmail.com',
      'Chef@Example.COM',
      'admin@yahoo.com',
    ]) {
      const pending = signIn(email, 'any-non-empty');

      jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

      await expect(pending).resolves.toEqual({
        ok: false,
        error: 'organizationOnly',
      });
    }
  });

  it('asks the chef for a password when it is blank', async () => {
    const pending = signIn(CHEF_EMAIL, '');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'passwordRequired',
    });
  });

  it('distinguishes a wrong chef password from a rejected organization', async () => {
    const wrongPassword = signIn(CHEF_EMAIL, 'nope');
    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);
    await expect(wrongPassword).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });

    const wrongEmail = signIn('stranger@gmail.com', CHEF_PASSWORD);
    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);
    await expect(wrongEmail).resolves.toEqual({
      ok: false,
      error: 'organizationOnly',
    });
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

  it('trims inputs before every check including credential matching', async () => {
    const pending = signIn(`  ${CHEF_EMAIL}  `, `  ${CHEF_PASSWORD}  `);

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({ ok: true, role: 'chef' });
  });

  it('applies precedence email first, then shape, then credentials', async () => {
    await expect(signIn('', '')).resolves.toEqual({
      ok: false,
      error: 'emailRequired',
    });
    await expect(signIn('chaitanya@', '')).resolves.toEqual({
      ok: false,
      error: 'emailInvalid',
    });
  });
});
