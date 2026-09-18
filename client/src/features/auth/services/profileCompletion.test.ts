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
const mockUpdatePassword = jest.fn();
const mockSignOut = jest.fn();
const mockGetIdToken = jest.fn();
const mockSaveUserProfile = jest.fn();
const mockConsumePendingAuthLink = jest.fn();

jest.mock('firebase/auth', () => ({
  signInWithEmailLink: (...args: unknown[]) => mockSignInWithLink(...args),
  updatePassword: (...args: unknown[]) => mockUpdatePassword(...args),
  signOut: (...args: unknown[]) => mockSignOut(...args),
}));

jest.mock('../../../services/registrationApi', () => ({
  saveUserProfile: (...args: unknown[]) => mockSaveUserProfile(...args),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => mockAuthState,
  getAuthenticatedEmail: () => mockAuthState.currentUser?.email ?? null,
}));

jest.mock('./verifiedEmailSource', () => ({
  consumePendingAuthLink: () => mockConsumePendingAuthLink(),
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
    mockUpdatePassword.mockReset().mockResolvedValue(undefined);
    mockSignOut.mockReset().mockResolvedValue(undefined);
    mockGetIdToken.mockReset().mockResolvedValue('id-token-1');
    mockSaveUserProfile.mockReset().mockResolvedValue({
      ok: true,
      retryable: false,
    });
    mockConsumePendingAuthLink.mockReset();
    mockConsumePendingAuthLink.mockReturnValue(null);
    mockAuthState.currentUser = null;
  });

  it('provisions from the stashed link, sets the password, saves the profile, and keeps the session', async () => {
    const linkUrl = 'http://localhost:8082/screen/verify?mode=signIn&oobCode=x';
    mockConsumePendingAuthLink.mockReturnValue(linkUrl);

    await completeAccount(validPayload);

    expect(mockConsumePendingAuthLink).toHaveBeenCalledTimes(1);
    expect(mockSignInWithLink).toHaveBeenCalledWith(
      expect.anything(),
      'alex@example.com',
      linkUrl,
    );
    expect(mockUpdatePassword).toHaveBeenCalledWith(
      expect.objectContaining({ uid: 'uid-new' }),
      'MySecure#Pass1',
    );
    expect(mockGetIdToken).toHaveBeenCalledTimes(1);
    expect(mockSaveUserProfile).toHaveBeenCalledWith({
      idToken: 'id-token-1',
      fullName: 'Alex Johnson',
      phoneNumber: '+919841000000',
    });
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('reuses an existing matching session when no link was stashed', async () => {
    authenticatedUser();

    await completeAccount(validPayload);

    expect(mockSignInWithLink).not.toHaveBeenCalled();
    expect(mockUpdatePassword).toHaveBeenCalledWith(
      mockAuthState.currentUser,
      'MySecure#Pass1',
    );
    expect(mockSaveUserProfile).toHaveBeenCalledTimes(1);
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('re-runs the password step safely when retrying after a failed save', async () => {
    authenticatedUser();

    await completeAccount(validPayload);
    await completeAccount(validPayload);

    expect(mockUpdatePassword).toHaveBeenCalledTimes(2);
    expect(mockSignOut).not.toHaveBeenCalled();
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
    expect(mockUpdatePassword).toHaveBeenCalledTimes(1);
    expect(mockSaveUserProfile).toHaveBeenCalledTimes(1);
  });

  it('refuses to touch Firebase when no session and no stashed link exist', async () => {
    await expect(completeAccount(validPayload)).rejects.toThrow(
      registration.sessionExpired,
    );
    expect(mockSignInWithLink).not.toHaveBeenCalled();
    expect(mockUpdatePassword).not.toHaveBeenCalled();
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
      expect(mockUpdatePassword).not.toHaveBeenCalled();
      expect(mockSaveUserProfile).not.toHaveBeenCalled();
    },
  );

  it('maps weak-password failures verbatim and stops before any write', async () => {
    authenticatedUser();
    mockUpdatePassword.mockRejectedValue(firebaseError('auth/weak-password'));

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
    expect(mockUpdatePassword).toHaveBeenCalledTimes(1);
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
    expect(mockUpdatePassword).toHaveBeenCalledTimes(1);
    expect(mockSignOut).not.toHaveBeenCalled();
  });
});
