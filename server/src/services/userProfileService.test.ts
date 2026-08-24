import { getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { auth } from 'firebase-admin';
import {
  InvalidSessionTokenError,
  saveUserProfile,
} from './userProfileService';

jest.mock('firebase-admin/app', () => ({
  getApp: jest.fn(() => ({ app: true })),
  cert: jest.fn(),
  initializeApp: jest.fn(),
}));

jest.mock('firebase-admin/firestore', () => ({
  getFirestore: jest.fn(),
}));

jest.mock('firebase-admin', () => ({
  auth: jest.fn(),
}));

jest.mock('../config/firebase', () => ({
  ensureFirebaseAdminApp: jest.fn(),
}));

const mockGetApp = jest.mocked(getApp);
const mockGetFirestore = jest.mocked(getFirestore);
const mockAuth = jest.mocked(auth);

function firestoreHarness() {
  const chain = {
    get: jest.fn().mockResolvedValue({ exists: false, get: jest.fn() }),
    set: jest.fn().mockResolvedValue(undefined),
  };
  const doc = jest.fn().mockReturnValue(chain);
  mockGetFirestore.mockReturnValue({ doc } as never);
  return { chain, doc };
}

describe('saveUserProfile', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockGetApp.mockReturnValue({ app: true } as never);
    mockAuth.mockReturnValue({
      verifyIdToken: jest
        .fn()
        .mockResolvedValue({ uid: 'uid-1', email: 'E2E@everest.engineering' }),
    } as never);
  });

  it('verifies the token and writes the profile document into the canteen database', async () => {
    const { chain } = firestoreHarness();

    const result = await saveUserProfile({
      idToken: 'token-abc',
      fullName: '  E2E Test User ',
      phoneNumber: '9876543210',
    });

    expect(mockAuth).toHaveBeenCalled();
    expect(mockGetFirestore).toHaveBeenCalledWith({ app: true }, 'canteen');
    expect(result).toStrictEqual({
      uid: 'uid-1',
      email: 'e2e@everest.engineering',
      fullName: 'E2E Test User',
      phoneNumber: '+19876543210',
    });
    expect(chain.set).toHaveBeenCalledTimes(1);
    const written = chain.set.mock.calls[0]![0] as Record<string, unknown>;
    expect(written.uid).toBe('uid-1');
    expect(written.fullName).toBe('E2E Test User');
    expect(written.email).toBe('e2e@everest.engineering');
    expect(written.phoneNumber).toBe('+19876543210');
    expect(written.profileComplete).toBe(true);
    expect(written.role).toBe('user');
    expect(written.status).toBe('active');
    expect(written.createdAt).toBeDefined();
    expect(written.updatedAt).toBeDefined();
  });

  it('stores a submitted E.164 phone number verbatim', async () => {
    const { chain } = firestoreHarness();

    const result = await saveUserProfile({
      idToken: 'token-abc',
      fullName: 'E2E Test User',
      phoneNumber: '+919876543210',
    });

    expect(result.phoneNumber).toBe('+919876543210');
    const written = chain.set.mock.calls[0]![0] as Record<string, unknown>;
    expect(written.phoneNumber).toBe('+919876543210');
  });

  it.each([
    ['', '', 'Full name is required'],
    ['Name', '', 'Phone number must contain 7-15 digits'],
    ['Name', '12ab', 'Phone number must contain 7-15 digits'],
  ])(
    'rejects invalid input (%j, %j)',
    async (fullName, phoneNumber, message) => {
      await expect(
        saveUserProfile({ idToken: 't', fullName, phoneNumber }),
      ).rejects.toMatchObject({
        name: 'ProfileValidationError',
        message,
      });
      expect(mockAuth).not.toHaveBeenCalled();
    },
  );

  it('throws InvalidSessionTokenError when verification fails', async () => {
    firestoreHarness();
    mockAuth.mockReturnValue({
      verifyIdToken: jest.fn().mockRejectedValue(new Error('expired')),
    } as never);

    await expect(
      saveUserProfile({
        idToken: 'bad-token',
        fullName: 'A Name',
        phoneNumber: '9876543210',
      }),
    ).rejects.toBeInstanceOf(InvalidSessionTokenError);
  });

  it('throws InvalidSessionTokenError when the token lacks an email claim', async () => {
    firestoreHarness();
    mockAuth.mockReturnValue({
      verifyIdToken: jest.fn().mockResolvedValue({ uid: 'uid-2' }),
    } as never);

    await expect(
      saveUserProfile({
        idToken: 'token-no-email',
        fullName: 'A Name',
        phoneNumber: '9876543210',
      }),
    ).rejects.toBeInstanceOf(InvalidSessionTokenError);
  });

  it('keeps the original createdAt when the profile already exists', async () => {
    const { chain } = firestoreHarness();
    chain.get.mockResolvedValue({
      exists: true,
      get: () => 'ORIGINAL_TIMESTAMP',
    });

    await saveUserProfile({
      idToken: 'token-abc',
      fullName: 'Updated Name',
      phoneNumber: '9876543210',
    });

    const written = chain.set.mock.calls[0]![0] as Record<string, unknown>;
    expect(written.createdAt).toBe('ORIGINAL_TIMESTAMP');
  });
});
