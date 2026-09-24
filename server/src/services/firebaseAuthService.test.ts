import {
  createSignInCustomToken,
  setPasswordForUser,
  signInWithPasswordServerSide,
} from './firebaseAuthService';

const mockAdminAuth = jest.fn();
const mockCreateCustomToken = jest.fn();
const mockUpdateUser = jest.fn();
const mockFetch = jest.fn();
const mockGetFirebaseWebApiKey = jest.fn();
const mockEnsureFirebaseAdminApp = jest.fn();

jest.mock('firebase-admin', () => ({
  auth: () => mockAdminAuth(),
}));
jest.mock('../config/firebase', () => ({
  ensureFirebaseAdminApp: () => mockEnsureFirebaseAdminApp(),
}));
jest.mock('../config/env', () => ({
  getFirebaseWebApiKey: () => mockGetFirebaseWebApiKey(),
}));

function jsonResponse(status: number, body: object): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

function authError(message: string): object {
  return { error: { message } };
}

beforeEach(() => {
  mockGetFirebaseWebApiKey.mockReturnValue('test-web-api-key');
  mockEnsureFirebaseAdminApp.mockReturnValue({});
  mockAdminAuth.mockReturnValue({
    createCustomToken: mockCreateCustomToken,
    updateUser: mockUpdateUser,
  });
  mockCreateCustomToken.mockReset().mockResolvedValue('custom-token-1');
  mockUpdateUser.mockReset().mockResolvedValue(undefined);
  mockFetch.mockReset();
  global.fetch = mockFetch as unknown as typeof fetch;
});

describe('signInWithPasswordServerSide', () => {
  it('verifies credentials against the Auth REST endpoint and returns the identity', async () => {
    mockFetch.mockResolvedValue(
      jsonResponse(200, { localId: 'uid-7', email: 'me@everest.engineering' }),
    );

    const outcome = await signInWithPasswordServerSide(
      'me@everest.engineering',
      'Suhail@49512',
    );

    expect(outcome).toEqual({
      kind: 'ok',
      uid: 'uid-7',
      email: 'me@everest.engineering',
    });
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain(
      'identitytoolkit.googleapis.com/v1/accounts:signInWithPassword',
    );
    expect(url).toContain('key=test-web-api-key');
    expect(JSON.parse(String(init.body))).toEqual({
      email: 'me@everest.engineering',
      password: 'Suhail@49512',
      returnSecureToken: true,
    });
  });

  it.each([
    'INVALID_LOGIN_CREDENTIALS',
    'EMAIL_NOT_FOUND',
    'INVALID_PASSWORD',
    'EMAIL_EXISTS',
  ])('maps %s to invalidCredentials', async (message) => {
    mockFetch.mockResolvedValue(jsonResponse(400, authError(message)));

    await expect(
      signInWithPasswordServerSide('me@everest.engineering', 'nope'),
    ).resolves.toEqual({ kind: 'invalidCredentials' });
  });

  it('maps USER_DISABLED to userDisabled', async () => {
    mockFetch.mockResolvedValue(jsonResponse(400, authError('USER_DISABLED')));

    await expect(
      signInWithPasswordServerSide('me@everest.engineering', 'nope'),
    ).resolves.toEqual({ kind: 'userDisabled' });
  });

  it('maps TOO_MANY_ATTEMPTS_TRY_LATER to rateLimited', async () => {
    mockFetch.mockResolvedValue(
      jsonResponse(400, authError('TOO_MANY_ATTEMPTS_TRY_LATER')),
    );

    await expect(
      signInWithPasswordServerSide('me@everest.engineering', 'nope'),
    ).resolves.toEqual({ kind: 'rateLimited' });
  });

  it('throws on unexpected Auth errors', async () => {
    mockFetch.mockResolvedValue(
      jsonResponse(500, { error: { message: 'INTERNAL' } }),
    );

    await expect(
      signInWithPasswordServerSide('me@everest.engineering', 'nope'),
    ).rejects.toThrow(/Firebase Auth sign-in rejected/);
  });

  it('treats a non-JSON error response as an unknown Auth failure', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error('invalid json');
      },
    } as unknown as Response);

    await expect(
      signInWithPasswordServerSide('me@everest.engineering', 'nope'),
    ).rejects.toThrow('Firebase Auth sign-in rejected (500): (no message)');
  });

  it('throws when the response carries no identity', async () => {
    mockFetch.mockResolvedValue(jsonResponse(200, {}));

    await expect(
      signInWithPasswordServerSide('me@everest.engineering', 'pw'),
    ).rejects.toThrow(/no user identity/);
  });
});

describe('createSignInCustomToken', () => {
  it('mints a custom token for the uid', async () => {
    await expect(createSignInCustomToken('uid-1')).resolves.toBe(
      'custom-token-1',
    );
    expect(mockCreateCustomToken).toHaveBeenCalledWith('uid-1');
  });
});

describe('setPasswordForUser', () => {
  it('applies the password via Admin SDK updateUser', async () => {
    await setPasswordForUser('uid-1', 'New#Pass1');

    expect(mockUpdateUser).toHaveBeenCalledWith('uid-1', {
      password: 'New#Pass1',
    });
  });
});
