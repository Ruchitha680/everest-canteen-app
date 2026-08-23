import { EmailAuthProvider } from 'firebase/auth';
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

const mockLink = jest.fn();
const mockCredential = jest.fn();
const mockSetDoc = jest.fn();
const mockDoc = jest.fn();

jest.mock('firebase/auth', () => ({
  EmailAuthProvider: {
    credential: (...args: unknown[]) => mockCredential(...args),
  },
  linkWithCredential: (...args: unknown[]) => mockLink(...args),
}));

jest.mock('firebase/firestore', () => ({
  doc: (...args: unknown[]) => mockDoc(...args),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
  serverTimestamp: () => 'SERVER_TIMESTAMP',
}));

const mockAuthState: {
  currentUser: { uid: string; email: string } | null;
} = {
  currentUser: {
    uid: 'uid-123',
    email: 'alex@example.com',
  },
};

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => mockAuthState,
  getFirebaseFirestore: () => ({ db: true }),
  getAuthenticatedEmail: () => mockAuthState.currentUser?.email ?? null,
}));

function firebaseError(code: string): object {
  return { code };
}

describe('completeAccount', () => {
  beforeEach(() => {
    mockLink.mockReset().mockResolvedValue(undefined);
    mockCredential.mockReset().mockImplementation((email, password) => ({
      email,
      password,
    }));
    mockSetDoc.mockReset().mockResolvedValue(undefined);
    mockDoc.mockReset();
    mockAuthState.currentUser = {
      uid: 'uid-123',
      email: 'alex@example.com',
    };
  });

  it('links the password with a credential built from the normalized email', async () => {
    await completeAccount(validPayload);

    expect(mockCredential).toHaveBeenCalledWith(
      'alex@example.com',
      'MySecure#Pass1',
    );
    expect(mockLink).toHaveBeenCalledWith(
      mockAuthState.currentUser,
      expect.objectContaining({ email: 'alex@example.com' }),
    );
  });

  it('writes the profile document keyed by uid after linking succeeds', async () => {
    await completeAccount(validPayload);

    expect(mockDoc).toHaveBeenCalledWith({ db: true }, 'users', 'uid-123');
    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    const document = mockSetDoc.mock.calls[0]![1];
    expect(document).toEqual({
      uid: 'uid-123',
      fullName: 'Alex Johnson',
      email: 'alex@example.com',
      phoneNumber: '+19841000000',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
      profileComplete: true,
      role: 'user',
      status: 'active',
    });
  });

  it('refuses to touch Firebase without an authenticated user', async () => {
    const originalUser = mockAuthState.currentUser;
    mockAuthState.currentUser = null;

    await expect(completeAccount(validPayload)).rejects.toThrow(
      registration.sessionExpired,
    );
    expect(mockLink).not.toHaveBeenCalled();
    expect(mockSetDoc).not.toHaveBeenCalled();

    mockAuthState.currentUser = originalUser;
  });

  it.each([
    ['auth/weak-password', registration.weakPassword],
    ['auth/provider-already-linked', registration.passwordAlreadySet],
    ['auth/credential-already-in-use', registration.passwordAlreadySet],
    ['auth/requires-recent-login', registration.sessionExpired],
    ['auth/network-request-failed', registration.genericError],
  ])(
    'maps %s to the verbatim inline message',
    async (code, expectedMessage) => {
      mockLink.mockRejectedValue(firebaseError(code));

      const error = await completeAccount(validPayload).catch(
        (caught: unknown) => caught,
      );

      expect(error).toBeInstanceOf(ProfileCompletionError);
      expect((error as ProfileCompletionError).kind).toBe('link');
      expect((error as ProfileCompletionError).message).toBe(expectedMessage);
      expect(mockSetDoc).not.toHaveBeenCalled();
    },
  );

  it('asks the user to retry saving when the Firestore write fails after linking', async () => {
    mockSetDoc.mockRejectedValue(new Error('firestore/unavailable'));

    const error = await completeAccount(validPayload).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProfileCompletionError);
    expect((error as ProfileCompletionError).kind).toBe('save');
    expect((error as ProfileCompletionError).message).toBe(
      registration.profileSaveFailed,
    );
    expect(mockLink).toHaveBeenCalledTimes(1);
  });
});
