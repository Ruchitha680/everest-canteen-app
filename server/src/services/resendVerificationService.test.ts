import { getCanteenFirestore } from '../config/firebase';
import { requestResendVerification } from './resendVerificationService';

jest.mock('firebase-admin/app', () => ({
  getApps: jest.fn(() => [{}]),
  getApp: jest.fn(),
  cert: jest.fn(),
  initializeApp: jest.fn(),
}));

jest.mock('firebase-admin/auth', () => ({
  getAuth: jest.fn(),
}));

jest.mock('firebase-admin', () => ({
  auth: () => ({
    getUserByEmail: mockGetUserByEmail,
    updateUser: mockUpdateUser,
  }),
}));

jest.mock('../config/firebase', () => ({
  ensureFirebaseAdminApp: jest.fn(),
  getCanteenFirestore: jest.fn(),
}));

const mockGetUserByEmail = jest.fn();
const mockUpdateUser = jest.fn();
const mockGetCanteenFirestore = jest.mocked(getCanteenFirestore);

function firestoreHarness(profile: {
  exists: boolean;
  profileComplete?: boolean;
}) {
  const snapshot = {
    exists: profile.exists,
    get: (key: string) => {
      if (key === 'profileComplete') {
        return profile.profileComplete;
      }
      return undefined;
    },
  };
  const docChain = { get: jest.fn().mockResolvedValue(snapshot) };
  const doc = jest.fn().mockReturnValue(docChain);
  mockGetCanteenFirestore.mockReturnValue({ doc } as never);
  return { doc, docChain };
}

describe('requestResendVerification', () => {
  beforeEach(() => {
    mockGetUserByEmail.mockReset();
    mockUpdateUser.mockReset();
    mockGetCanteenFirestore.mockReset();
  });

  it('returns userNotFound for an unknown email without touching auth state', async () => {
    mockGetUserByEmail.mockRejectedValue({ code: 'auth/user-not-found' });

    await expect(
      requestResendVerification('ghost@everest.engineering'),
    ).resolves.toEqual({ kind: 'userNotFound' });
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  it('propagates unexpected admin errors', async () => {
    mockGetUserByEmail.mockRejectedValue(new Error('quota exceeded'));

    await expect(
      requestResendVerification('alice@everest.engineering'),
    ).rejects.toThrow('quota exceeded');
  });

  it('refuses to rotate for an already-verified account', async () => {
    mockGetUserByEmail.mockResolvedValue({
      uid: 'u1',
      emailVerified: true,
    });

    await expect(
      requestResendVerification('alice@everest.engineering'),
    ).resolves.toEqual({ kind: 'alreadyRegistered' });
    expect(mockGetCanteenFirestore).not.toHaveBeenCalled();
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  it('refuses to rotate when the account has a completed profile', async () => {
    mockGetUserByEmail.mockResolvedValue({
      uid: 'u1',
      emailVerified: false,
    });
    firestoreHarness({ exists: true, profileComplete: true });

    await expect(
      requestResendVerification('pending@everest.engineering'),
    ).resolves.toEqual({ kind: 'alreadyRegistered' });
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  it('rotates and returns a temp password only for a genuinely pending account', async () => {
    mockGetUserByEmail.mockResolvedValue({
      uid: 'u1',
      emailVerified: false,
    });
    const { doc } = firestoreHarness({ exists: false });

    const outcome = await requestResendVerification(
      'pending@everest.engineering',
    );

    expect(doc).toHaveBeenCalledWith('users/u1');
    expect(mockUpdateUser).toHaveBeenCalledWith('u1', {
      password: expect.any(String),
    });
    if (outcome.kind === 'rotated') {
      expect(outcome.tempPassword.length).toBeGreaterThan(16);
    } else {
      throw new Error('expected a rotated outcome');
    }
  });
});
