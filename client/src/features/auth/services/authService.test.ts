import {
  isUserEmail,
  signIn,
  signOut,
  SIGN_IN_LATENCY_MS,
  validateEmail,
} from './authService';

const CHEF_EMAIL = 'chef.user@example.com';
const CHEF_PASSWORD = 'test-password-123';
const USER_DOMAIN = '@everest.engineering';

const mockSignInWithCustomToken = jest.fn();
const mockFirebaseSignOut = jest.fn();
const mockGetFirebaseAuth = jest.fn();
const mockFetch = jest.fn();
const mockCheckSession = jest.fn();
const mockLogoutSession = jest.fn();
const mockStoreOwnSession = jest.fn();
const mockGetOwnSession = jest.fn();
const mockGetDeviceId = jest.fn();
const mockRequestPasswordLogin = jest.fn();
const mockEncryptPassword = jest.fn();

jest.mock('firebase/auth', () => ({
  signInWithCustomToken: (...args: unknown[]) =>
    mockSignInWithCustomToken(...args),
  signOut: (...args: unknown[]) => mockFirebaseSignOut(...args),
}));
jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: (...args: unknown[]) => mockGetFirebaseAuth(...args),
}));
jest.mock('./sessionService', () => ({
  checkSession: (...args: unknown[]) => mockCheckSession(...args),
  logoutSession: (...args: unknown[]) => mockLogoutSession(...args),
}));
jest.mock('../services/sessionTracker', () => ({
  storeOwnSession: (uid: string, sessionId: string) =>
    mockStoreOwnSession(uid, sessionId),
  getOwnSession: (uid: string) => mockGetOwnSession(uid),
}));
jest.mock('./deviceIdentity', () => ({
  getDeviceId: (...args: unknown[]) => mockGetDeviceId(...args),
}));
jest.mock('../../../services/authApi', () => ({
  requestPasswordLogin: (...args: unknown[]) =>
    mockRequestPasswordLogin(...args),
}));
jest.mock('../utils/passwordEncryption', () => {
  const actual = jest.requireActual('../utils/passwordEncryption');
  return {
    ...actual,
    encryptPassword: (password: string) => mockEncryptPassword(password),
  };
});

function mockUserDirectory(exists: boolean | null): void {
  if (exists === null) {
    mockFetch.mockRejectedValue(new Error('network down'));
    return;
  }
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => ({ exists }),
  });
}

function mockUserDirectoryCalledWith(): string | null {
  const url = mockFetch.mock.calls[0]?.[0] as string | undefined;
  if (typeof url !== 'string') {
    return null;
  }
  return decodeURIComponent(url.split('email=')[1] ?? '');
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_CHEF_EMAIL = CHEF_EMAIL;
  process.env.EXPO_PUBLIC_CHEF_PASSWORD = CHEF_PASSWORD;
  process.env.EXPO_PUBLIC_USER_DOMAIN = USER_DOMAIN;
  mockSignInWithCustomToken.mockReset();
  mockSignInWithCustomToken.mockResolvedValue({ user: { uid: 'test-uid' } });
  mockGetFirebaseAuth.mockReset();
  mockGetFirebaseAuth.mockReturnValue({});
  mockFetch.mockReset();
  mockCheckSession.mockReset();
  mockCheckSession.mockResolvedValue({
    ok: true,
    status: 'registered',
    sessionId: 'test-session-id',
  });
  mockLogoutSession.mockReset();
  mockLogoutSession.mockResolvedValue({ ok: true });
  mockStoreOwnSession.mockReset();
  mockGetOwnSession.mockReset();
  mockGetOwnSession.mockResolvedValue('own-session-1');
  mockGetDeviceId.mockReset();
  mockGetDeviceId.mockResolvedValue('device-1');
  mockRequestPasswordLogin.mockReset();
  mockRequestPasswordLogin.mockResolvedValue({
    ok: true,
    token: 'custom-token-1',
  });
  mockEncryptPassword.mockReset();
  mockEncryptPassword.mockImplementation((password: string) =>
    password ? `enc:${password}` : null,
  );
  mockUserDirectory(true);
  global.fetch = mockFetch as unknown as typeof fetch;
});

afterEach(() => {
  delete process.env.EXPO_PUBLIC_CHEF_EMAIL;
  delete process.env.EXPO_PUBLIC_CHEF_PASSWORD;
  delete process.env.EXPO_PUBLIC_USER_DOMAIN;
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

  it('signs the configured chef in through the ciphertext login flow', async () => {
    const pending = signIn(CHEF_EMAIL, CHEF_PASSWORD);

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'chef',
      sessionPersisted: true,
      sessionId: 'test-session-id',
    });
    expect(mockEncryptPassword).toHaveBeenCalledWith(CHEF_PASSWORD);
    expect(mockRequestPasswordLogin).toHaveBeenCalledWith(
      CHEF_EMAIL.toLowerCase(),
      `enc:${CHEF_PASSWORD}`,
    );
    expect(mockSignInWithCustomToken).toHaveBeenCalledWith(
      {},
      'custom-token-1',
    );
  });

  it('maps a rejected login (invalid credentials) for the chef', async () => {
    mockRequestPasswordLogin.mockResolvedValueOnce({
      ok: false,
      error: 'invalidCredentials',
      retryable: false,
    });

    const pending = signIn(CHEF_EMAIL, CHEF_PASSWORD);

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
    expect(mockSignInWithCustomToken).not.toHaveBeenCalled();
  });

  it('signs a registered user in via the custom token', async () => {
    const pending = signIn('Chaitanya@Everest.engineering', 'test@123');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'user',
      sessionPersisted: true,
      sessionId: 'test-session-id',
    });
    expect(mockUserDirectoryCalledWith()).toBe('chaitanya@everest.engineering');
    expect(mockRequestPasswordLogin).toHaveBeenCalledWith(
      'chaitanya@everest.engineering',
      'enc:test@123',
    );
    expect(mockSignInWithCustomToken).toHaveBeenCalledWith(
      {},
      'custom-token-1',
    );
  });

  it('does not let a rejected session check reject the whole sign-in', async () => {
    mockCheckSession.mockRejectedValueOnce(new Error('session-check down'));

    const pending = signIn('chaitanya@everest.engineering', 'test@123');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'networkError',
    });
  });

  it('does not let a failing local session bookmark fail the sign-in', async () => {
    mockGetFirebaseAuth.mockReturnValue({
      currentUser: { uid: 'uid-real-1' },
    });
    mockStoreOwnSession.mockImplementationOnce(() => {
      throw new Error('quota exceeded');
    });

    const pending = signIn('chaitanya@everest.engineering', 'test@123');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'user',
      sessionPersisted: true,
      sessionId: 'test-session-id',
    });
    expect(mockStoreOwnSession).toHaveBeenCalled();
  });

  it('never sends the plaintext password over the wire', async () => {
    const pending = signIn('chaitanya@everest.engineering', 'hunter2');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await pending;
    expect(mockRequestPasswordLogin.mock.calls[0]?.[1]).toBe('enc:hunter2');
    expect(mockRequestPasswordLogin.mock.calls[0]?.[1]).toContain('enc:');
  });

  it('refuses to sign in when no login public key is configured', async () => {
    mockEncryptPassword.mockReturnValue(null);

    const pending = signIn('chaitanya@everest.engineering', 'test@123');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'unexpectedError',
    });
    expect(mockRequestPasswordLogin).not.toHaveBeenCalled();
    expect(mockSignInWithCustomToken).not.toHaveBeenCalled();
  });

  it('fails fast with the invalid-password error when a pasted ciphertext is entered', async () => {
    const pasted =
      'enc:' +
      'vZ1yR6GzbxAWajlGMRIV0awpdkUILT1mbIeGoMfDSalVJw+fWGAJxrLuApAK1lWDvBkwsN8ntYI3hSJa90yX0YI6ihT/OabXhPfIao5LjhVDpcOTnXlh4EMq/G3jy7YYV+AmZBhNzt89blR8u9kATOgtfOnF7DpOlYtotqdAU7G/4Xi+8/CmA2GlBD80PrCRs+9euSF9o4fCaGj6YPFaERfzUE1NWE+wWgsWj2E+9fpu839brP81JpJopfOZ5bAyMtyVUjkJb17mZHNAJBMNb/cO3DmA1QsELvzX6dzB1anmJQZ13NzAZT3adfpIIDs+VXEusvmrPAgX+dLvEh6H0g==';

    const pending = signIn('chaitanya@everest.engineering', pasted);

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
    expect(mockEncryptPassword).not.toHaveBeenCalled();
    expect(mockRequestPasswordLogin).not.toHaveBeenCalled();
    expect(mockSignInWithCustomToken).not.toHaveBeenCalled();
  });

  it('fails fast with the invalid-password error when a bare prefix-less ciphertext blob is pasted', async () => {
    const bareBlob =
      'vZ1yR6GzbxAWajlGMRIV0awpdkUILT1mbIeGoMfDSalVJw+fWGAJxrLuApAK1lWDvBkwsN8ntYI3hSJa90yX0YI6ihT/OabXhPfIao5LjhVDpcOTnXlh4EMq/G3jy7YYV+AmZBhNzt89blR8u9kATOgtfOnF7DpOlYtotqdAU7G/4Xi+8/CmA2GlBD80PrCRs+9euSF9o4fCaGj6YPFaERfzUE1NWE+wWgsWj2E+9fpu839brP81JpJopfOZ5bAyMtyVUjkJb17mZHNAJBMNb/cO3DmA1QsELvzX6dzB1anmJQZ13NzAZT3adfpIIDs+VXEusvmrPAgX+dLvEh6H0g==';

    const pending = signIn('chaitanya@everest.engineering', bareBlob);

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
    expect(mockEncryptPassword).not.toHaveBeenCalled();
    expect(mockRequestPasswordLogin).not.toHaveBeenCalled();
    expect(mockSignInWithCustomToken).not.toHaveBeenCalled();
  });

  it('still treats a real password that merely starts with enc: as a password', async () => {
    const pending = signIn('chaitanya@everest.engineering', 'enc:pizza');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'user',
      sessionPersisted: true,
      sessionId: 'test-session-id',
    });
    expect(mockEncryptPassword).toHaveBeenCalledWith('enc:pizza');
  });

  it('still encrypts a password exactly at the RSA-2048 message ceiling', async () => {
    const ceilingPassword = 'a'.repeat(245);

    const pending = signIn('chaitanya@everest.engineering', ceilingPassword);

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'user',
      sessionPersisted: true,
      sessionId: 'test-session-id',
    });
    expect(mockEncryptPassword).toHaveBeenCalledWith(ceilingPassword);
  });

  it.each([
    ['invalidCredentials', 'invalidCredentials'],
    ['userDisabled', 'userDisabled'],
    ['rateLimited', 'tooManyRequests'],
    ['networkError', 'networkError'],
    ['unexpectedResponse', 'unexpectedError'],
  ] as const)('maps a %s login outcome to %s', async (outcome, expected) => {
    mockRequestPasswordLogin.mockResolvedValueOnce({
      ok: false,
      error: outcome,
      retryable: false,
    });

    const pending = signIn('chaitanya@everest.engineering', 'wrong-pass');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: expected,
    });
    expect(mockSignInWithCustomToken).not.toHaveBeenCalled();
  });

  it('blocks the login flow when no users profile matches the email', async () => {
    mockUserDirectory(false);

    const pending = signIn('nobody@everest.engineering', 'some-pass');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'accountNotFound',
    });
    expect(mockUserDirectoryCalledWith()).toBe('nobody@everest.engineering');
    expect(mockRequestPasswordLogin).not.toHaveBeenCalled();
    expect(mockSignInWithCustomToken).not.toHaveBeenCalled();
  });

  it('falls through to the login API when the pre-check is inconclusive', async () => {
    mockUserDirectory(null);
    mockRequestPasswordLogin.mockResolvedValueOnce({
      ok: false,
      error: 'invalidCredentials',
      retryable: false,
    });

    const pending = signIn('chaitanya@everest.engineering', 'some-pass');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
    expect(mockRequestPasswordLogin).toHaveBeenCalled();
  });

  it('asks for a password before contacting anything else when it is blank', async () => {
    const pending = signIn('Chaitanya@EVEREST.engineering', '');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'passwordRequired',
    });
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockEncryptPassword).not.toHaveBeenCalled();
    expect(mockRequestPasswordLogin).not.toHaveBeenCalled();
  });

  it('rejects a wrong chef password via the login API', async () => {
    mockRequestPasswordLogin.mockResolvedValueOnce({
      ok: false,
      error: 'invalidCredentials',
      retryable: false,
    });

    const pending = signIn(CHEF_EMAIL, 'nope');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
    expect(mockRequestPasswordLogin).toHaveBeenCalledWith(
      CHEF_EMAIL.toLowerCase(),
      'enc:nope',
    );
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
    expect(mockRequestPasswordLogin).not.toHaveBeenCalled();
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
    mockRequestPasswordLogin.mockResolvedValueOnce({
      ok: false,
      error: 'invalidCredentials',
      retryable: false,
    });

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

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'chef',
      sessionPersisted: true,
      sessionId: 'test-session-id',
    });
    expect(mockEncryptPassword).toHaveBeenCalledWith(CHEF_PASSWORD);
    expect(mockRequestPasswordLogin).toHaveBeenCalledWith(
      CHEF_EMAIL.toLowerCase(),
      `enc:${CHEF_PASSWORD}`,
    );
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

describe('signIn chef persistence (spec 010 R3)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('signs the chef in via the login API when the account exists', async () => {
    const pending = signIn(CHEF_EMAIL, CHEF_PASSWORD);
    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'chef',
      sessionPersisted: true,
      sessionId: 'test-session-id',
    });
    expect(mockRequestPasswordLogin).toHaveBeenCalledWith(
      CHEF_EMAIL.toLowerCase(),
      `enc:${CHEF_PASSWORD}`,
    );
    expect(mockSignInWithCustomToken).toHaveBeenCalledWith(
      {},
      'custom-token-1',
    );
  });

  it('rejects unknown Firebase chef accounts instead of simulating', async () => {
    mockRequestPasswordLogin.mockResolvedValueOnce({
      ok: false,
      error: 'invalidCredentials',
      retryable: false,
    });

    const pending = signIn(CHEF_EMAIL, CHEF_PASSWORD);
    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
    expect(mockSignInWithCustomToken).not.toHaveBeenCalled();
  });

  it('reports persisted sessions for users', async () => {
    const pending = signIn('chaitanya@everest.engineering', 'test@123');
    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toMatchObject({
      ok: true,
      sessionPersisted: true,
    });
  });
});

describe('signIn chef single-session conflict', () => {
  const existingSession = {
    sessionId: 'chef-other-device-session',
    createdAt: '2026-08-30T00:00:00.000Z',
    lastActiveAt: '2026-08-30T00:00:00.000Z',
  };

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('flags an active chef session as a conflict so the prompt can show', async () => {
    mockCheckSession.mockResolvedValueOnce({
      ok: true,
      status: 'conflict',
      sessionId: 'new-chef-session',
      existingSession,
    });

    const pending = signIn(CHEF_EMAIL, CHEF_PASSWORD);
    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'chef',
      sessionPersisted: true,
      sessionConflict: true,
      conflictInfo: existingSession,
    });
    expect(mockSignInWithCustomToken).toHaveBeenCalled();
  });

  it('reports the same conflict the same way for users (shared flow)', async () => {
    mockCheckSession.mockResolvedValueOnce({
      ok: true,
      status: 'conflict',
      sessionId: 'new-user-session',
      existingSession,
    });

    const pending = signIn('chaitanya@everest.engineering', 'test@123');
    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'user',
      sessionPersisted: true,
      sessionConflict: true,
      conflictInfo: existingSession,
    });
  });

  it('enters the live session silently when it belongs to this same browser', async () => {
    mockGetFirebaseAuth.mockReturnValue({
      currentUser: { uid: 'chef-uid-1' },
    });
    mockGetOwnSession.mockResolvedValueOnce(existingSession.sessionId);
    mockCheckSession.mockResolvedValueOnce({
      ok: true,
      status: 'conflict',
      sessionId: 'new-chef-session',
      existingSession,
    });

    const pending = signIn(CHEF_EMAIL, CHEF_PASSWORD);
    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'chef',
      sessionPersisted: true,
      sessionId: existingSession.sessionId,
    });
    expect(mockSignInWithCustomToken).toHaveBeenCalled();
  });

  it('keeps the takeover prompt for a different device whose record differs', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'uid-x' } });
    mockGetOwnSession.mockResolvedValueOnce('other-device-session');
    mockCheckSession.mockResolvedValueOnce({
      ok: true,
      status: 'conflict',
      sessionId: 'new-user-session',
      existingSession,
    });

    const pending = signIn('chaitanya@everest.engineering', 'test@123');
    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'user',
      sessionPersisted: true,
      sessionConflict: true,
      conflictInfo: existingSession,
    });
  });
});

describe('signOut (spec 010)', () => {
  beforeEach(() => {
    mockFirebaseSignOut.mockReset();
    mockGetFirebaseAuth.mockReset().mockReturnValue({ appId: 'test-auth' });
  });

  it('ends the persisted Firebase session', async () => {
    mockFirebaseSignOut.mockResolvedValueOnce(undefined);

    await expect(signOut()).resolves.toBeUndefined();

    const [authArg] = mockFirebaseSignOut.mock.calls[0] ?? [];
    expect(authArg).toEqual({ appId: 'test-auth' });
  });

  it('passes the stored own sessionId to the server logout', async () => {
    mockGetFirebaseAuth.mockReturnValue({
      currentUser: { uid: 'uid-1' },
      appId: 'test-auth',
    });
    mockGetOwnSession.mockResolvedValue('own-session-1');
    mockFirebaseSignOut.mockResolvedValueOnce(undefined);

    await expect(signOut()).resolves.toBeUndefined();

    expect(mockGetOwnSession).toHaveBeenCalledWith('uid-1');
    expect(mockLogoutSession).toHaveBeenCalledWith('own-session-1');
  });

  it('resolves even when the underlying revoke fails (best-effort)', async () => {
    mockFirebaseSignOut.mockRejectedValueOnce(new Error('no current user'));

    await expect(signOut()).resolves.toBeUndefined();
  });
});
