import strings from '../../../constants/strings.json';
import { completeAccount } from './profileCompletion';
import { ProfileCompletionError } from '../types';

const registration = strings.auth.registration;

const validPayload = {
  fullName: '  Alex Johnson  ',
  email: '  Alex@Example.COM ',
  phoneNumber: '9841000000',
  password: 'MySecure#Pass1',
};

const mockSignInWithLink = jest.fn();
const mockSignOut = jest.fn();
const mockGetIdToken = jest.fn();
const mockSaveUserProfile = jest.fn();
const mockConsumePendingAuthLink = jest.fn();
const mockRequestPasswordSet = jest.fn();
const mockEncryptPassword = jest.fn();
const mockEstablishRegistrationSession = jest.fn();

jest.mock('firebase/auth', () => ({
  signInWithEmailLink: (...args: unknown[]) => mockSignInWithLink(...args),
  signOut: (...args: unknown[]) => mockSignOut(...args),
}));

jest.mock('../../../services/registrationApi', () => ({
  saveUserProfile: (...args: unknown[]) => mockSaveUserProfile(...args),
}));

jest.mock('../../../services/authApi', () => ({
  requestPasswordSet: (...args: unknown[]) => mockRequestPasswordSet(...args),
}));

jest.mock('../utils/passwordEncryption', () => ({
  encryptPassword: (password: string) => mockEncryptPassword(password),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => mockAuthState,
  getAuthenticatedEmail: () => mockAuthState.currentUser?.email ?? null,
}));

jest.mock('./verifiedEmailSource', () => ({
  consumePendingAuthLink: () => mockConsumePendingAuthLink(),
}));

jest.mock('./verificationSession', () => ({
  establishRegistrationSession: (...args: unknown[]) =>
    mockEstablishRegistrationSession(...args),
}));

interface MockUserShape {
  uid: string;
  email: string;
  getIdToken: jest.Mock;
}

const mockAuthState: {
  currentUser: MockUserShape | null;
} = {
  currentUser: null,
};

function firebaseError(code: string): object {
  return { code };
}

function makeUser(uid: string): MockUserShape {
  return {
    uid,
    email: 'alex@example.com',
    getIdToken: mockGetIdToken,
  };
}

function authenticatedUser(): void {
  mockAuthState.currentUser = makeUser('uid-123');
}

describe('completeAccount', () => {
  beforeEach(() => {
    mockSignInWithLink.mockReset().mockImplementation(async () => {
      mockAuthState.currentUser = makeUser('uid-new');
      return { user: mockAuthState.currentUser };
    });
    mockSignOut.mockReset().mockResolvedValue(undefined);
    mockGetIdToken.mockReset().mockResolvedValue('id-token-1');
    mockSaveUserProfile.mockReset().mockResolvedValue({
      ok: true,
      retryable: false,
    });
    mockConsumePendingAuthLink.mockReset();
    mockConsumePendingAuthLink.mockReturnValue(null);
    mockRequestPasswordSet.mockReset().mockResolvedValue({ ok: true });
    mockEncryptPassword
      .mockReset()
      .mockImplementation((password: string) =>
        password ? `enc:${password}` : null,
      );
    mockEstablishRegistrationSession
      .mockReset()
      .mockResolvedValue({ ok: true });
    mockAuthState.currentUser = null;
  });

  it('provisions from the stashed link, sets the password via the API, saves the profile, and keeps the session', async () => {
    const linkUrl = 'http://localhost:8082/screen/verify?mode=signIn&oobCode=x';
    mockConsumePendingAuthLink.mockReturnValue(linkUrl);
    mockGetIdToken
      .mockResolvedValueOnce('id-token-1')
      .mockResolvedValueOnce('id-token-2');

    await completeAccount(validPayload);

    expect(mockConsumePendingAuthLink).toHaveBeenCalledTimes(1);
    expect(mockSignInWithLink).toHaveBeenCalledWith(
      expect.anything(),
      'alex@example.com',
      linkUrl,
    );
    expect(mockEncryptPassword).toHaveBeenCalledWith('MySecure#Pass1');
    expect(mockRequestPasswordSet).toHaveBeenCalledWith(
      'id-token-1',
      'enc:MySecure#Pass1',
    );
    expect(mockEstablishRegistrationSession).toHaveBeenCalledWith(
      'alex@example.com',
    );
    expect(mockGetIdToken).toHaveBeenCalledTimes(2);
    expect(mockSaveUserProfile).toHaveBeenCalledWith({
      idToken: 'id-token-2',
      fullName: 'Alex Johnson',
      phoneNumber: '+919841000000',
    });
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('reuses an existing matching session when no link was stashed', async () => {
    authenticatedUser();

    await completeAccount(validPayload);

    expect(mockSignInWithLink).not.toHaveBeenCalled();
    expect(mockRequestPasswordSet).toHaveBeenCalledWith(
      'id-token-1',
      'enc:MySecure#Pass1',
    );
    expect(mockSaveUserProfile).toHaveBeenCalledTimes(1);
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('re-runs the password step safely when retrying after a failed save', async () => {
    authenticatedUser();

    await completeAccount(validPayload);
    await completeAccount(validPayload);

    expect(mockRequestPasswordSet).toHaveBeenCalledTimes(2);
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('treats an already-completed registration as success without saving again', async () => {
    authenticatedUser();
    mockEstablishRegistrationSession.mockResolvedValue({
      ok: false,
      kind: 'alreadyCompleted',
    });

    await expect(completeAccount(validPayload)).resolves.toBeUndefined();

    expect(mockRequestPasswordSet).toHaveBeenCalledTimes(1);
    expect(mockSaveUserProfile).not.toHaveBeenCalled();
  });

  it('prefers a fresh link sign-in over a stale matching session', async () => {
    authenticatedUser();
    const linkUrl =
      'http://localhost:8082/screen/verify?mode=signIn&oobCode=fresh';
    mockConsumePendingAuthLink.mockReturnValue(linkUrl);

    await completeAccount(validPayload);

    expect(mockSignInWithLink).toHaveBeenCalledWith(
      expect.anything(),
      'alex@example.com',
      linkUrl,
    );
    expect(mockRequestPasswordSet).toHaveBeenCalledTimes(1);
    expect(mockSaveUserProfile).toHaveBeenCalledTimes(1);
  });

  it('refuses to contact anything when no session and no stashed link exist', async () => {
    await expect(completeAccount(validPayload)).rejects.toThrow(
      registration.sessionExpired,
    );
    expect(mockSignInWithLink).not.toHaveBeenCalled();
    expect(mockEncryptPassword).not.toHaveBeenCalled();
    expect(mockRequestPasswordSet).not.toHaveBeenCalled();
    expect(mockSaveUserProfile).not.toHaveBeenCalled();
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it.each([
    ['auth/invalid-action-code'],
    ['auth/requires-recent-login'],
    ['auth/user-mismatch'],
  ])(
    'maps a failed deferred sign-in (%s) to the session message',
    async (code) => {
      mockConsumePendingAuthLink.mockReturnValue('http://link');
      mockSignInWithLink.mockRejectedValue(firebaseError(code));

      const error = await completeAccount(validPayload).catch(
        (caught: unknown) => caught,
      );

      expect(error).toBeInstanceOf(ProfileCompletionError);
      expect((error as ProfileCompletionError).kind).toBe('link');
      expect((error as ProfileCompletionError).message).toBe(
        registration.sessionExpired,
      );
      expect(mockEncryptPassword).not.toHaveBeenCalled();
      expect(mockRequestPasswordSet).not.toHaveBeenCalled();
      expect(mockSaveUserProfile).not.toHaveBeenCalled();
    },
  );

  it('maps a weak-password rejection from the API verbatim and stops before any write', async () => {
    authenticatedUser();
    mockRequestPasswordSet.mockResolvedValue({
      ok: false,
      error: 'weakPassword',
      retryable: false,
    });

    const error = await completeAccount(validPayload).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProfileCompletionError);
    expect((error as ProfileCompletionError).kind).toBe('link');
    expect((error as ProfileCompletionError).message).toBe(
      registration.weakPassword,
    );
    expect(mockSaveUserProfile).not.toHaveBeenCalled();
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it.each([
    ['unauthorized', registration.sessionExpired],
    ['invalidEncryptedPassword', registration.sessionExpired],
    ['rateLimited', registration.genericError],
    ['networkError', registration.genericError],
    ['unexpectedResponse', registration.genericError],
  ] as const)(
    'maps a %s API rejection to the right message',
    async (code, message) => {
      authenticatedUser();
      mockRequestPasswordSet.mockResolvedValue({
        ok: false,
        error: code,
        retryable: false,
      });

      const error = await completeAccount(validPayload).catch(
        (caught: unknown) => caught,
      );

      expect(error).toBeInstanceOf(ProfileCompletionError);
      expect((error as ProfileCompletionError).kind).toBe('link');
      expect((error as ProfileCompletionError).message).toBe(message);
      expect(mockSaveUserProfile).not.toHaveBeenCalled();
    },
  );

  it('maps a failed session re-establishment to the session message and never saves', async () => {
    authenticatedUser();
    mockEstablishRegistrationSession.mockResolvedValue({
      ok: false,
      kind: 'transient',
    });

    const error = await completeAccount(validPayload).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProfileCompletionError);
    expect((error as ProfileCompletionError).kind).toBe('link');
    expect((error as ProfileCompletionError).message).toBe(
      registration.sessionExpired,
    );
    expect(mockRequestPasswordSet).toHaveBeenCalledTimes(1);
    expect(mockSaveUserProfile).not.toHaveBeenCalled();
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('maps a missing session after re-auth to the session message and never saves', async () => {
    authenticatedUser();
    mockEstablishRegistrationSession.mockImplementation(async () => {
      mockAuthState.currentUser = null;
      return { ok: true };
    });

    const error = await completeAccount(validPayload).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProfileCompletionError);
    expect((error as ProfileCompletionError).kind).toBe('link');
    expect((error as ProfileCompletionError).message).toBe(
      registration.sessionExpired,
    );
    expect(mockRequestPasswordSet).toHaveBeenCalledTimes(1);
    expect(mockSaveUserProfile).not.toHaveBeenCalled();
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('refuses to proceed when the password cannot be encrypted', async () => {
    authenticatedUser();
    mockEncryptPassword.mockReturnValue(null);

    const error = await completeAccount(validPayload).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProfileCompletionError);
    expect((error as ProfileCompletionError).kind).toBe('link');
    expect((error as ProfileCompletionError).message).toBe(
      registration.genericError,
    );
    expect(mockRequestPasswordSet).not.toHaveBeenCalled();
    expect(mockSaveUserProfile).not.toHaveBeenCalled();
  });

  it('asks the user to retry saving when the profile write fails, keeping them signed in', async () => {
    authenticatedUser();
    mockSaveUserProfile.mockResolvedValue({ ok: false, retryable: true });

    const error = await completeAccount(validPayload).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProfileCompletionError);
    expect((error as ProfileCompletionError).kind).toBe('save');
    expect((error as ProfileCompletionError).message).toBe(
      registration.profileSaveFailed,
    );
    expect(mockRequestPasswordSet).toHaveBeenCalledTimes(1);
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('reports a duplicate email verbatim and never signs out or completes', async () => {
    authenticatedUser();
    mockSaveUserProfile.mockResolvedValue({
      ok: false,
      retryable: false,
      alreadyRegistered: true,
    });

    const error = await completeAccount(validPayload).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProfileCompletionError);
    expect((error as ProfileCompletionError).kind).toBe('save');
    expect((error as ProfileCompletionError).message).toBe(
      registration.emailAlreadyRegistered,
    );
    expect(mockRequestPasswordSet).toHaveBeenCalledTimes(1);
    expect(mockSignOut).not.toHaveBeenCalled();
  });
});
