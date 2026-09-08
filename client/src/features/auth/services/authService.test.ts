import {
  isUserEmail,
  signIn,
  signOut,
  SIGN_IN_LATENCY_MS,
  validateEmail,
} from './authService';

const CHEF_EMAIL = 'everestadmin007@gmail.com';
const CHEF_PASSWORD = '31@Aug26';
const USER_DOMAIN = '@everest.engineering';

const mockFirebaseSignIn = jest.fn();
const mockFirebaseSignOut = jest.fn();
const mockGetFirebaseAuth = jest.fn();
const mockFetch = jest.fn();
const mockCheckSession = jest.fn();
const mockLogoutSession = jest.fn();
const mockStoreOwnSession = jest.fn();
const mockGetOwnSession = jest.fn();

jest.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: (...args: unknown[]) =>
    mockFirebaseSignIn(...args),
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

function authError(code: string): Error {
  return Object.assign(new Error(code), { code });
}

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
  mockFirebaseSignIn.mockReset();
  mockFirebaseSignIn.mockRejectedValue(authError('auth/invalid-credential'));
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

  it('signs the configured chef in through real Firebase auth', async () => {
    mockFirebaseSignIn.mockResolvedValueOnce({
      user: { uid: 'chef-uid-1' },
    });

    const pending = signIn(CHEF_EMAIL, CHEF_PASSWORD);

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'chef',
      sessionPersisted: true,
      sessionId: 'test-session-id',
    });
    expect(mockFirebaseSignIn).toHaveBeenCalledWith(
      {},
      CHEF_EMAIL.toLowerCase(),
      CHEF_PASSWORD,
    );
  });

  it('maps a rejected Firebase sign-in for the chef to invalidCredentials', async () => {
    const pending = signIn(CHEF_EMAIL, CHEF_PASSWORD);

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
  });

  it('signs a registered user in with the correct email and password', async () => {
    mockFirebaseSignIn.mockResolvedValueOnce({
      user: { uid: 'uid-real-1' },
    });

    const pending = signIn('Chaitanya@Everest.engineering', 'test@123');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'user',
      sessionPersisted: true,
      sessionId: 'test-session-id',
    });
    expect(mockUserDirectoryCalledWith()).toBe('chaitanya@everest.engineering');
    expect(mockFirebaseSignIn).toHaveBeenCalledWith(
      {},
      'chaitanya@everest.engineering',
      'test@123',
    );
  });

  it('does not let a rejected session check reject the whole sign-in', async () => {
    mockFirebaseSignIn.mockResolvedValueOnce({
      user: { uid: 'uid-real-1' },
    });
    mockCheckSession.mockRejectedValueOnce(new Error('session-check down'));

    const pending = signIn('chaitanya@everest.engineering', 'test@123');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'networkError',
    });
  });

  it('does not let a failing local session bookmark fail the sign-in', async () => {
    mockFirebaseSignIn.mockResolvedValueOnce({
      user: { uid: 'uid-real-1' },
    });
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

  it.each([['auth/invalid-credential'], ['auth/wrong-password']])(
    'maps %s to invalidCredentials for a wrong password',
    async (code) => {
      mockFirebaseSignIn.mockRejectedValueOnce(authError(code));

      const pending = signIn('chaitanya@everest.engineering', 'wrong-pass');

      jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

      await expect(pending).resolves.toEqual({
        ok: false,
        error: 'invalidCredentials',
      });
    },
  );

  it.each([
    ['auth/too-many-requests', 'tooManyRequests'],
    ['auth/user-disabled', 'userDisabled'],
    ['auth/network-request-failed', 'networkError'],
  ] as const)('maps %s from Firebase to %s', async (code, expectedError) => {
    mockFirebaseSignIn.mockRejectedValueOnce(authError(code));

    const pending = signIn('chaitanya@everest.engineering', 'some-pass');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: expectedError,
    });
  });

  it('blocks Firebase sign-in when no users profile matches the email', async () => {
    mockUserDirectory(false);
    mockFirebaseSignIn.mockResolvedValueOnce({ user: { uid: 'uid-x' } });

    const pending = signIn('nobody@everest.engineering', 'some-pass');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'accountNotFound',
    });
    expect(mockUserDirectoryCalledWith()).toBe('nobody@everest.engineering');
    expect(mockFirebaseSignIn).not.toHaveBeenCalled();
  });

  it('falls back to Firebase sign-in when the pre-check is inconclusive', async () => {
    mockUserDirectory(null);
    mockFirebaseSignIn.mockRejectedValueOnce(authError('auth/user-not-found'));

    const pending = signIn('chaitanya@everest.engineering', 'some-pass');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
    expect(mockFirebaseSignIn).toHaveBeenCalled();
  });

  it('asks a user for a password before contacting anything else when it is blank', async () => {
    const pending = signIn('Chaitanya@EVEREST.engineering', '');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'passwordRequired',
    });
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockFirebaseSignIn).not.toHaveBeenCalled();
  });

  it('rejects a wrong chef password via Firebase Auth', async () => {
    mockFirebaseSignIn.mockRejectedValueOnce(
      authError('auth/invalid-credential'),
    );

    const pending = signIn(CHEF_EMAIL, 'nope');

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
    expect(mockFirebaseSignIn).toHaveBeenCalledWith(
      {},
      CHEF_EMAIL.toLowerCase(),
      'nope',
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
    mockFirebaseSignIn.mockResolvedValueOnce({
      user: { uid: 'chef-uid-1' },
    });

    const pending = signIn(`  ${CHEF_EMAIL}  `, `  ${CHEF_PASSWORD}  `);

    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'chef',
      sessionPersisted: true,
      sessionId: 'test-session-id',
    });
    expect(mockFirebaseSignIn).toHaveBeenCalledWith(
      {},
      CHEF_EMAIL.toLowerCase(),
      CHEF_PASSWORD,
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

  it('signs the chef into Firebase first when the account exists', async () => {
    mockFirebaseSignIn.mockResolvedValueOnce({ user: { uid: 'chef-uid-1' } });

    const pending = signIn(CHEF_EMAIL, CHEF_PASSWORD);
    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: true,
      role: 'chef',
      sessionPersisted: true,
      sessionId: 'test-session-id',
    });
    expect(mockFirebaseSignIn).toHaveBeenCalledWith(
      {},
      CHEF_EMAIL,
      CHEF_PASSWORD,
    );
  });

  it('rejects unknown Firebase chef accounts instead of simulating', async () => {
    mockFirebaseSignIn.mockRejectedValueOnce(
      authError('auth/invalid-credential'),
    );

    const pending = signIn(CHEF_EMAIL, CHEF_PASSWORD);
    jest.advanceTimersByTime(SIGN_IN_LATENCY_MS);

    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'invalidCredentials',
    });
  });

  it('reports persisted sessions for users', async () => {
    mockFirebaseSignIn.mockResolvedValueOnce({ user: { uid: 'uid-x' } });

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
    mockFirebaseSignIn.mockResolvedValueOnce({ user: { uid: 'chef-uid-1' } });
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
    expect(mockFirebaseSignIn).toHaveBeenCalled();
  });

  it('reports the same conflict the same way for users (shared flow)', async () => {
    mockFirebaseSignIn.mockResolvedValueOnce({ user: { uid: 'uid-x' } });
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
    mockFirebaseSignIn.mockResolvedValueOnce({ user: { uid: 'chef-uid-1' } });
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
    // No takeover prompt and no new server registration for a same-browser tab.
    expect(mockFirebaseSignIn).toHaveBeenCalled();
  });

  it('keeps the takeover prompt for a different device whose record differs', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'uid-x' } });
    mockFirebaseSignIn.mockResolvedValueOnce({ user: { uid: 'uid-x' } });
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
    mockFirebaseSignOut.mockRejectedValueOnce(
      authError('auth/no-current-user'),
    );

    await expect(signOut()).resolves.toBeUndefined();
  });
});
