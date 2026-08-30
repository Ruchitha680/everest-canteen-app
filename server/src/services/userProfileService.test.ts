import { auth } from 'firebase-admin';
import {
  DuplicateProfileEmailError,
  getProfileByEmail,
  InvalidSessionTokenError,
  saveUserProfile,
} from './userProfileService';
import { getCanteenFirestore } from '../config/firebase';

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
  getCanteenFirestore: jest.fn(),
}));

const mockAuth = jest.mocked(auth);
const mockGetCanteenFirestore = jest.mocked(getCanteenFirestore);

interface ProfileSnapshot {
  exists: boolean;
  get(key: string): unknown;
}

function firestoreHarness(options?: {
  existingProfile?: ProfileSnapshot;
  emailLookupDocs?: Array<{ id: string; data: () => Record<string, unknown> }>;
}) {
  const docChain = {
    get:
      options?.existingProfile !== undefined
        ? jest.fn().mockResolvedValue(options.existingProfile)
        : jest.fn().mockResolvedValue({ exists: false, get: jest.fn() }),
    set: jest.fn().mockResolvedValue(undefined),
  };
  const doc = jest.fn().mockReturnValue(docChain);

  const queryChain = {
    where: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    get: jest.fn().mockResolvedValue({
      empty: (options?.emailLookupDocs ?? []).length === 0,
      docs: options?.emailLookupDocs ?? [],
    }),
  };
  const collection = jest.fn().mockReturnValue(queryChain);

  mockGetCanteenFirestore.mockReturnValue({
    doc,
    collection,
  } as never);
  return { docChain, queryChain, doc, collection };
}

function ownedProfileDoc(uid: string) {
  return [
    {
      id: uid,
      data: () => ({
        uid,
        email: 'e2e@everest.engineering',
        fullName: 'Existing User',
        phoneNumber: '+19876543210',
      }),
    },
  ];
}

describe('saveUserProfile', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockAuth.mockReturnValue({
      verifyIdToken: jest
        .fn()
        .mockResolvedValue({ uid: 'uid-1', email: 'E2E@everest.engineering' }),
    } as never);
  });

  it('verifies the token and writes the profile document into the canteen database', async () => {
    const { docChain } = firestoreHarness();

    const result = await saveUserProfile({
      idToken: 'token-abc',
      fullName: '  E2E Test User ',
      phoneNumber: '9876543210',
    });

    expect(mockAuth).toHaveBeenCalled();
    expect(mockGetCanteenFirestore).toHaveBeenCalled();
    expect(result).toStrictEqual({
      uid: 'uid-1',
      email: 'e2e@everest.engineering',
      fullName: 'E2E Test User',
      phoneNumber: '+19876543210',
    });
    expect(docChain.set).toHaveBeenCalledTimes(1);
    const written = docChain.set.mock.calls[0]![0] as Record<string, unknown>;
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
    const { docChain } = firestoreHarness();

    const result = await saveUserProfile({
      idToken: 'token-abc',
      fullName: 'E2E Test User',
      phoneNumber: '+919876543210',
    });

    expect(result.phoneNumber).toBe('+919876543210');
    const written = docChain.set.mock.calls[0]![0] as Record<string, unknown>;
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
    const { docChain } = firestoreHarness({
      existingProfile: { exists: true, get: () => 'ORIGINAL_TIMESTAMP' },
    });

    await saveUserProfile({
      idToken: 'token-abc',
      fullName: 'Updated Name',
      phoneNumber: '9876543210',
    });

    const written = docChain.set.mock.calls[0]![0] as Record<string, unknown>;
    expect(written.createdAt).toBe('ORIGINAL_TIMESTAMP');
  });

  it('refuses to create a profile when another account already owns the email', async () => {
    const { docChain, queryChain } = firestoreHarness({
      emailLookupDocs: ownedProfileDoc('uid-other'),
    });

    await expect(
      saveUserProfile({
        idToken: 'token-abc',
        fullName: 'Duplicate Attempt',
        phoneNumber: '9876543210',
      }),
    ).rejects.toBeInstanceOf(DuplicateProfileEmailError);

    expect(queryChain.where).toHaveBeenCalledWith(
      'email',
      '==',
      'e2e@everest.engineering',
    );
    expect(docChain.set).not.toHaveBeenCalled();
  });

  it('allows a retrying save when the existing email owner is the same uid', async () => {
    const { docChain } = firestoreHarness({
      emailLookupDocs: ownedProfileDoc('uid-1'),
    });

    await expect(
      saveUserProfile({
        idToken: 'token-abc',
        fullName: 'Retry Save',
        phoneNumber: '9876543210',
      }),
    ).resolves.toMatchObject({ uid: 'uid-1' });

    expect(docChain.set).toHaveBeenCalledTimes(1);
  });
});

describe('getProfileByEmail', () => {
  function collectionHarness(
    docs: Array<{ id: string; data: () => Record<string, unknown> }>,
  ) {
    const snapshot = { docs, empty: docs.length === 0 };
    const chain = {
      where: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      get: jest.fn().mockResolvedValue(snapshot),
    };
    const collection = jest.fn().mockReturnValue(chain);
    mockGetCanteenFirestore.mockReturnValue({
      doc: jest.fn(),
      collection,
    } as never);
    return { chain, collection };
  }

  it('returns the stored registration role with the profile', async () => {
    collectionHarness([
      {
        id: 'uid-1',
        data: () => ({
          uid: 'uid-1',
          email: 'member@everest.engineering',
          fullName: 'Member One',
          phoneNumber: null,
          role: 'user',
        }),
      },
    ]);

    const profile = await getProfileByEmail('Member@Everest.Engineering');

    expect(profile?.role).toBe('user');
    expect(profile?.email).toBe('member@everest.engineering');
  });

  it('omits the role field for legacy documents without one', async () => {
    collectionHarness([
      {
        id: 'uid-2',
        data: () => ({
          uid: 'uid-2',
          email: 'legacy@everest.engineering',
          fullName: 'Legacy Member',
          phoneNumber: null,
        }),
      },
    ]);

    const profile = await getProfileByEmail('legacy@everest.engineering');

    expect(profile).not.toBeNull();
    expect('role' in (profile as unknown as Record<string, unknown>)).toBe(
      false,
    );
  });

  it('returns null when no account document exists', async () => {
    collectionHarness([]);

    const profile = await getProfileByEmail('ghost@everest.engineering');

    expect(profile).toBeNull();
  });
});
