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

interface MockUserShape {
  uid: string;
  email: string;
  providerData: Array<{ providerId: string }>;
  getIdToken: jest.Mock;
}

const mockSignInWithLink = jest.fn();
const mockLinkWithCredential = jest.fn();
const mockEmailCredential = jest.fn();
const mockSignOut = jest.fn();
const mockGetIdToken = jest.fn();
const mockSaveUserProfile = jest.fn();
const mockConsumePendingAuthLink = jest.fn();

jest.mock('firebase/auth', () => ({
  signInWithEmailLink: (...args: unknown[]) => mockSignInWithLink(...args),
  linkWithCredential: (...args: unknown[]) => mockLinkWithCredential(...args),
  EmailAuthProvider: {
    credential: (...args: unknown[]) => mockEmailCredential(...args),
  },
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

const mockAuthState: {
  currentUser: MockUserShape | null;
} = {
  currentUser: null,
};

function firebaseError(code: string): object {
  return { code };
}

function makeUser(uid: string, withPasswordProvider = false): MockUserShape {
  return {
    uid,
    email: 'alex@example.com',
    providerData: withPasswordProvider
      ? [{ providerId: 'password' }]
      : [{ providerId: 'firebase' }],
    getIdToken: mockGetIdToken,
  };
}

function authenticatedUser(withPasswordProvider = false): void {
  mockAuthState.currentUser = makeUser('uid-123', withPasswordProvider);
}

describe('completeAccount', () => {
  beforeEach(() => {
    mockSignInWithLink.mockReset().mockImplementation(async () => {
      mockAuthState.currentUser = makeUser('uid-new');
      return { user: mockAuthState.currentUser };
    });
    mockLinkWithCredential.mockReset().mockResolvedValue(undefined);
    mockEmailCredential.mockReset().mockReturnValue({ providerId: 'password' });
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

  it('provisions from the stashed link, links the password, saves the profile, then signs out', async () => {
    const linkUrl = 'http://localhost:8082/screen/verify?mode=signIn&oobCode=x';
    mockConsumePendingAuthLink.mockReturnValue(linkUrl);

    await completeAccount(validPayload);

    expect(mockConsumePendingAuthLink).toHaveBeenCalledTimes(1);
    expect(mockSignInWithLink).toHaveBeenCalledWith(
      expect.anything(),
      'alex@example.com',
      linkUrl,
    );
    expect(mockEmailCredential).toHaveBeenCalledWith(
      'alex@example.com',
      'MySecure#Pass1',
    );
    expect(mockLinkWithCredential).toHaveBeenCalledWith(
      expect.objectContaining({ uid: 'uid-new' }),
      { providerId: 'password' },
    );
    expect(mockGetIdToken).toHaveBeenCalledTimes(1);
    expect(mockSaveUserProfile).toHaveBeenCalledWith({
      idToken: 'id-token-1',
      fullName: 'Alex Johnson',
      phoneNumber: '+919841000000',
    });
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('reuses an existing matching session when no link was stashed', async () => {
    authenticatedUser();

    await completeAccount(validPayload);

    expect(mockSignInWithLink).not.toHaveBeenCalled();
    expect(mockLinkWithCredential).toHaveBeenCalledWith(
      mockAuthState.currentUser,
      { providerId: 'password' },
    );
    expect(mockSaveUserProfile).toHaveBeenCalledTimes(1);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('skips password linking on retry when the account already has a password', async () => {
    authenticatedUser(true);

    await completeAccount(validPayload);

    expect(mockLinkWithCredential).not.toHaveBeenCalled();
    expect(mockSaveUserProfile).toHaveBeenCalledTimes(1);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('prefers a fresh link sign-in over a stale matching session', async () => {
    authenticatedUser(true);
    const linkUrl =
      'http://localhost:8082/screen/verify?mode=signIn&oobCode=fresh';
    mockConsumePendingAuthLink.mockReturnValue(linkUrl);

    await completeAccount(validPayload);

    expect(mockSignInWithLink).toHaveBeenCalledWith(
      expect.anything(),
      'alex@example.com',
      linkUrl,
    );
    // The freshly signed-in user has no password provider yet.
    expect(mockLinkWithCredential).toHaveBeenCalledTimes(1);
    expect(mockSaveUserProfile).toHaveBeenCalledTimes(1);
  });

  it('refuses to touch Firebase when no session and no stashed link exist', async () => {
    await expect(completeAccount(validPayload)).rejects.toThrow(
      registration.sessionExpired,
    );
    expect(mockSignInWithLink).not.toHaveBeenCalled();
    expect(mockLinkWithCredential).not.toHaveBeenCalled();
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
      expect(mockLinkWithCredential).not.toHaveBeenCalled();
      expect(mockSaveUserProfile).not.toHaveBeenCalled();
    },
  );

  it('maps weak-password failures from the linking step verbatim', async () => {
    mockConsumePendingAuthLink.mockReturnValue('http://link');
    mockLinkWithCredential.mockRejectedValue(
      firebaseError('auth/weak-password'),
    );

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
    ['auth/provider-already-linked'],
    ['auth/credential-already-in-use'],
  ])('maps %s to the already-has-a-password message', async (code) => {
    authenticatedUser();
    mockLinkWithCredential.mockRejectedValue(firebaseError(code));

    const error = await completeAccount(validPayload).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProfileCompletionError);
    expect((error as ProfileCompletionError).message).toBe(
      registration.passwordAlreadySet,
    );
    expect(mockSaveUserProfile).not.toHaveBeenCalled();
  });

  it('asks the user to retry saving when the profile write fails, keeping them signed in', async () => {
    mockConsumePendingAuthLink.mockReturnValue('http://link');
    mockSaveUserProfile.mockResolvedValue({ ok: false, retryable: true });

    const error = await completeAccount(validPayload).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProfileCompletionError);
    expect((error as ProfileCompletionError).kind).toBe('save');
    expect((error as ProfileCompletionError).message).toBe(
      registration.profileSaveFailed,
    );
    expect(mockLinkWithCredential).toHaveBeenCalledTimes(1);
    expect(mockSignOut).not.toHaveBeenCalled();
  });
});
