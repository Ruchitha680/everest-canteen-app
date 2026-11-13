import { requestRegistrationSessionToken } from './registrationSessionService';

const mockEnsureFirebaseAdminApp = jest.fn();
const mockAdminAuth = jest.fn();
const mockGetUserByEmail = jest.fn();
const mockCreateCustomToken = jest.fn();
const mockGetCanteenFirestore = jest.fn();
const mockDocGet = jest.fn();

jest.mock('firebase-admin', () => ({
  auth: () => mockAdminAuth(),
}));
jest.mock('../config/firebase', () => ({
  ensureFirebaseAdminApp: () => mockEnsureFirebaseAdminApp(),
  getCanteenFirestore: () => mockGetCanteenFirestore(),
}));

function authError(code: string, message: string): unknown {
  return { code, message };
}

interface MockUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface MockProfileDoc {
  exists: boolean;
  get: (field: string) => unknown;
}

function makeDoc(exists: boolean, profileComplete?: boolean): MockProfileDoc {
  return {
    exists,
    get: (field: string) =>
      field === 'profileComplete' ? profileComplete : undefined,
  };
}

beforeEach(() => {
  mockEnsureFirebaseAdminApp.mockReset().mockReturnValue({});
  mockAdminAuth.mockReturnValue({
    getUserByEmail: mockGetUserByEmail,
    createCustomToken: mockCreateCustomToken,
  });
  mockGetUserByEmail.mockReset();
  mockCreateCustomToken.mockReset().mockResolvedValue('custom-token-1');
  mockGetCanteenFirestore.mockReset().mockReturnValue({
    doc: () => ({ get: mockDocGet }),
  });
  mockDocGet.mockReset();
});

describe('requestRegistrationSessionToken', () => {
  const user: MockUser = {
    uid: 'user-1',
    email: 'alice@everest.engineering',
    emailVerified: true,
  };

  it('initializes the Admin SDK before looking the user up', async () => {
    mockGetUserByEmail.mockResolvedValue(user);
    mockDocGet.mockResolvedValue(makeDoc(false));

    await requestRegistrationSessionToken('alice@everest.engineering');

    expect(mockEnsureFirebaseAdminApp).toHaveBeenCalled();
    expect(mockGetUserByEmail).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
  });

  it('returns userNotFound when the email has no account', async () => {
    mockGetUserByEmail.mockRejectedValue(
      authError('auth/user-not-found', 'No user.'),
    );

    await expect(
      requestRegistrationSessionToken('ghost@everest.engineering'),
    ).resolves.toEqual({ kind: 'userNotFound' });
    expect(mockCreateCustomToken).not.toHaveBeenCalled();
  });

  it('rethrows auth errors other than user-not-found', async () => {
    mockGetUserByEmail.mockRejectedValue(
      authError('auth/invalid-email', 'Bad.'),
    );

    await expect(
      requestRegistrationSessionToken('nope@everest.engineering'),
    ).rejects.toMatchObject({ code: 'auth/invalid-email' });
  });

  it('returns emailNotVerified while the account is unverified', async () => {
    mockGetUserByEmail.mockResolvedValue({ ...user, emailVerified: false });

    await expect(
      requestRegistrationSessionToken('alice@everest.engineering'),
    ).resolves.toEqual({ kind: 'emailNotVerified' });
    expect(mockDocGet).not.toHaveBeenCalled();
  });

  it('returns alreadyCompleted when the profile already has profileComplete=true', async () => {
    mockGetUserByEmail.mockResolvedValue(user);
    mockDocGet.mockResolvedValue(makeDoc(true, true));

    await expect(
      requestRegistrationSessionToken('alice@everest.engineering'),
    ).resolves.toEqual({ kind: 'alreadyCompleted' });
    expect(mockCreateCustomToken).not.toHaveBeenCalled();
  });

  it('mints a custom token when the user has no stored profile', async () => {
    mockGetUserByEmail.mockResolvedValue(user);
    mockDocGet.mockResolvedValue(makeDoc(false));

    await expect(
      requestRegistrationSessionToken('alice@everest.engineering'),
    ).resolves.toEqual({ kind: 'created', token: 'custom-token-1' });
    expect(mockCreateCustomToken).toHaveBeenCalledWith('user-1');
  });

  it('mints a custom token when the profile exists but registration is incomplete', async () => {
    mockGetUserByEmail.mockResolvedValue(user);
    mockDocGet.mockResolvedValue(makeDoc(true, false));

    await expect(
      requestRegistrationSessionToken('alice@everest.engineering'),
    ).resolves.toEqual({ kind: 'created', token: 'custom-token-1' });
  });
});
