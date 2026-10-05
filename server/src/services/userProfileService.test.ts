import { auth } from 'firebase-admin';
import {
  DuplicateProfileEmailError,
  ensureChefProfile,
  getProfileByEmail,
  ProfileValidationError,
  updateProfileFields,
  saveUserProfile,
  deleteUserProfile,
} from './userProfileService';
import { getCanteenFirestore } from '../config/firebase';
import { deleteSession } from '../models/sessionModel';
import { deleteCart } from '../models/cartModel';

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

jest.mock('../models/sessionModel', () => ({ deleteSession: jest.fn() }));
jest.mock('../models/cartModel', () => ({ deleteCart: jest.fn() }));

const mockAuth = jest.mocked(auth);
const mockGetCanteenFirestore = jest.mocked(getCanteenFirestore);
const mockDeleteSession = jest.mocked(deleteSession);
const mockDeleteCart = jest.mocked(deleteCart);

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
        phoneNumber: '+918123674699',
      }),
    },
  ];
}

describe('saveUserProfile', () => {
  const VERIFIED_IDENTITY = {
    uid: 'uid-1',
    email: 'E2E@everest.engineering',
  };

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('writes the profile document using the verified identity', async () => {
    const { docChain } = firestoreHarness();

    const result = await saveUserProfile({
      ...VERIFIED_IDENTITY,
      fullName: '  E2E Test User ',
      phoneNumber: '9876543210',
    });

    expect(mockGetCanteenFirestore).toHaveBeenCalled();
    expect(result).toStrictEqual({
      uid: 'uid-1',
      email: 'e2e@everest.engineering',
      fullName: 'E2E Test User',
      phoneNumber: '+919876543210',
    });
    expect(docChain.set).toHaveBeenCalledTimes(1);
    const written = docChain.set.mock.calls[0]![0] as Record<string, unknown>;
    expect(written.uid).toBe('uid-1');
    expect(written.fullName).toBe('E2E Test User');
    expect(written.email).toBe('e2e@everest.engineering');
    expect(written.phoneNumber).toBe('+919876543210');
    expect(written.profileComplete).toBe(true);
    expect(written.role).toBe('user');
    expect(written.status).toBe('active');
    expect(written.createdAt).toBeDefined();
    expect(written.updatedAt).toBeDefined();
  });

  it('rejects a save with a blank account id', async () => {
    await expect(
      saveUserProfile({
        uid: '',
        email: 'e2e@everest.engineering',
        fullName: 'E2E Test User',
        phoneNumber: '9876543210',
      }),
    ).rejects.toBeInstanceOf(ProfileValidationError);
  });

  it('stores a submitted E.164 phone number verbatim', async () => {
    const { docChain } = firestoreHarness();

    const result = await saveUserProfile({
      ...VERIFIED_IDENTITY,
      fullName: 'E2E Test User',
      phoneNumber: '+919876543210',
    });

    expect(result.phoneNumber).toBe('+919876543210');
    const written = docChain.set.mock.calls[0]![0] as Record<string, unknown>;
    expect(written.phoneNumber).toBe('+919876543210');
  });

  it('defaults a bare national number to the +91 country code', async () => {
    const { docChain } = firestoreHarness();

    const result = await saveUserProfile({
      ...VERIFIED_IDENTITY,
      fullName: 'E2E Test User',
      phoneNumber: '8123674699',
    });

    expect(result.phoneNumber).toBe('+918123674699');
    const written = docChain.set.mock.calls[0]![0] as Record<string, unknown>;
    expect(written.phoneNumber).toBe('+918123674699');
  });

  it.each([
    ['', '', 'Full name is required'],
    ['Name', '', 'Enter a valid 10-digit mobile number starting with 6-9.'],
    ['Name', '12ab', 'Enter a valid 10-digit mobile number starting with 6-9.'],
    [
      'Name',
      '1234567890',
      'Enter a valid 10-digit mobile number starting with 6-9.',
    ],
    [
      'Name',
      '+441234567890',
      'Enter a valid 10-digit mobile number starting with 6-9.',
    ],
  ])(
    'rejects invalid input (%j, %j)',
    async (fullName, phoneNumber, message) => {
      await expect(
        saveUserProfile({
          ...VERIFIED_IDENTITY,
          fullName,
          phoneNumber,
        }),
      ).rejects.toMatchObject({
        name: 'ProfileValidationError',
        message,
      });
      expect(mockGetCanteenFirestore).not.toHaveBeenCalled();
    },
  );

  it('rejects when the verified identity carries no email', async () => {
    await expect(
      saveUserProfile({
        uid: 'uid-1',
        email: '',
        fullName: 'A Name',
        phoneNumber: '9876543210',
      }),
    ).rejects.toMatchObject({
      name: 'ProfileValidationError',
      message: 'A verified email is required',
    });
  });

  it('keeps the original createdAt when the profile already exists', async () => {
    const { docChain } = firestoreHarness({
      existingProfile: { exists: true, get: () => 'ORIGINAL_TIMESTAMP' },
    });

    await saveUserProfile({
      ...VERIFIED_IDENTITY,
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
        ...VERIFIED_IDENTITY,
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
        ...VERIFIED_IDENTITY,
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

describe('updateProfileFields', () => {
  function snapshot(options?: {
    email?: string;
    phoneNumber?: string | null;
  }): ProfileSnapshot {
    return {
      exists: true,
      get: (key: string) => {
        if (key === 'email') {
          return options?.email ?? 'member@everest.engineering';
        }
        if (key === 'phoneNumber') {
          return options?.phoneNumber !== undefined
            ? options.phoneNumber
            : null;
        }
        return undefined;
      },
    };
  }

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('updates the editable fields and preserves the stored email', async () => {
    const { docChain, doc } = firestoreHarness({
      existingProfile: snapshot({ email: 'original@everest.engineering' }),
    });

    const result = await updateProfileFields({
      uid: 'uid-1',
      fullName: 'Updated Name',
      phoneNumber: '9876543210',
    });

    expect(doc).toHaveBeenCalledWith('users/uid-1');
    const written = docChain.set.mock.calls[0]![0] as Record<string, unknown>;
    expect(written.uid).toBe('uid-1');
    expect(written.fullName).toBe('Updated Name');
    expect(written.phoneNumber).toBe('+919876543210');
    expect(written.email).toBe('original@everest.engineering');
    expect(written.updatedAt).toBeDefined();
    expect(docChain.set.mock.calls[0]![1]).toEqual({ merge: true });
    expect(result).toEqual({
      uid: 'uid-1',
      email: 'original@everest.engineering',
      fullName: 'Updated Name',
      phoneNumber: '+919876543210',
    });
  });

  it('accepts an already-prefixed phone number and keeps it canonical', async () => {
    const { docChain } = firestoreHarness({
      existingProfile: snapshot(),
    });

    const result = await updateProfileFields({
      uid: 'uid-1',
      fullName: 'Updated Name',
      phoneNumber: '+919876543210',
    });

    const written = docChain.set.mock.calls[0]![0] as Record<string, unknown>;
    expect(written.phoneNumber).toBe('+919876543210');
    expect(result.phoneNumber).toBe('+919876543210');
  });

  it('throws a not-found error for unknown accounts', async () => {
    firestoreHarness();

    await expect(
      updateProfileFields({
        uid: 'gone',
        fullName: 'A Name',
        phoneNumber: '9876543210',
      }),
    ).rejects.toThrow('Profile account not found');
  });

  it('rejects a blank account id before touching the database', async () => {
    await expect(
      updateProfileFields({
        uid: '   ',
        fullName: 'A Name',
        phoneNumber: '9876543210',
      }),
    ).rejects.toBeInstanceOf(ProfileValidationError);
    expect(mockGetCanteenFirestore).not.toHaveBeenCalled();
  });

  it('rejects invalid names before reading the document', async () => {
    const { docChain } = firestoreHarness({
      existingProfile: snapshot(),
    });

    await expect(
      updateProfileFields({
        uid: 'uid-1',
        fullName: '123',
        phoneNumber: '9876543210',
      }),
    ).rejects.toThrow('letters only');

    expect(docChain.set).not.toHaveBeenCalled();
  });

  it('rejects an invalid mobile number before reading the document', async () => {
    const { docChain } = firestoreHarness({
      existingProfile: snapshot(),
    });

    await expect(
      updateProfileFields({
        uid: 'uid-1',
        fullName: 'A Name',
        phoneNumber: '12345',
      }),
    ).rejects.toThrow('10-digit');

    expect(docChain.set).not.toHaveBeenCalled();
  });
});

describe('ensureChefProfile', () => {
  function chefHarness(existingProfile?: ProfileSnapshot) {
    const docChain = {
      get:
        existingProfile !== undefined
          ? jest.fn().mockResolvedValue(existingProfile)
          : jest.fn().mockResolvedValue({ exists: false, get: jest.fn() }),
      set: jest.fn().mockResolvedValue(undefined),
    };
    const doc = jest.fn().mockReturnValue(docChain);
    mockGetCanteenFirestore.mockReturnValue({
      doc,
    } as never);
    return { docChain, doc };
  }

  it('creates the chef profile document with the chef role', async () => {
    const { docChain, doc } = chefHarness();

    await ensureChefProfile('chef-uid', 'Ramesh@Gmail.com');

    expect(doc).toHaveBeenCalledWith('users/chef-uid');
    const written = docChain.get;
    expect(written).toHaveBeenCalled();
    expect(docChain.set).toHaveBeenCalledTimes(1);
    const data = docChain.set.mock.calls[0]![0] as Record<string, unknown>;
    expect(data.uid).toBe('chef-uid');
    expect(data.email).toBe('ramesh@gmail.com');
    expect(data.role).toBe('chef');
    expect(data.status).toBe('active');
    expect(data.profileComplete).toBe(true);
    expect(data.createdAt).toBeDefined();
    expect(data.updatedAt).toBeDefined();
    expect(docChain.set.mock.calls[0]![1]).toEqual({ merge: true });
  });

  it('preserves the original createdAt and merges into an existing document', async () => {
    const { docChain } = chefHarness({
      exists: true,
      get: () => 'ORIGINAL_TIMESTAMP',
    });

    await ensureChefProfile('chef-uid', 'ramesh@gmail.com');

    const data = docChain.set.mock.calls[0]![0] as Record<string, unknown>;
    expect(data.createdAt).toBe('ORIGINAL_TIMESTAMP');
    expect(docChain.set.mock.calls[0]![1]).toEqual({ merge: true });
  });
});

describe('deleteUserProfile', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockAuth.mockReturnValue({
      deleteUser: jest.fn().mockResolvedValue(undefined),
    } as never);
  });

  function deleteHarness(options: {
    ongoingOrders: boolean;
    orderDocs?: number;
  }) {
    const batchDelete = jest.fn();
    const batchCommit = jest.fn().mockResolvedValue(undefined);
    const batch = jest.fn().mockReturnValue({
      delete: batchDelete,
      commit: batchCommit,
    });
    const userDocDelete = jest.fn().mockResolvedValue(undefined);
    const doc = jest.fn().mockImplementation((path: string) => {
      if (path.startsWith('users/')) {
        return { delete: userDocDelete };
      }
      return {
        get: jest.fn().mockResolvedValue({ exists: false }),
        delete: jest.fn().mockResolvedValue(undefined),
      };
    });
    // `hasOngoingOrders` fires the first `get()` on the orders query; the
    // cleanup query in `deleteUserProfile` fires the second. Snapshot them by
    // position so the block and the batch-deletion paths stay independent.
    const ongoingDocs = options.ongoingOrders ? [{}] : [];
    const uidDocs = Array.from({ length: options.orderDocs ?? 0 }, () => ({}));
    const snapshots = [ongoingDocs, uidDocs];
    let calls = 0;
    const queryChain = {
      where: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      get: jest.fn().mockImplementation(() => {
        const docs = snapshots[calls++ % snapshots.length]!;
        return Promise.resolve({ docs, empty: docs.length === 0 });
      }),
    };
    const collection = jest.fn().mockReturnValue(queryChain);
    mockGetCanteenFirestore.mockReturnValue({
      doc,
      collection,
      batch,
    } as never);
    return { batchDelete, batchCommit, userDocDelete, batch };
  }

  it('deletes the profile, session, and cart documents', async () => {
    const { batchDelete, batchCommit, userDocDelete } = deleteHarness({
      ongoingOrders: false,
    });
    mockDeleteSession.mockResolvedValue(true);
    mockDeleteCart.mockResolvedValue(true);

    await deleteUserProfile('uid-1');

    // No order documents exist, so the batch runs with nothing to delete.
    expect(batchDelete).not.toHaveBeenCalled();
    expect(batchCommit).toHaveBeenCalled();
    // The user profile document is removed.
    expect(userDocDelete).toHaveBeenCalled();
    // The single-doc-per-uid session and cart records are removed too.
    expect(mockDeleteSession).toHaveBeenCalledWith('uid-1');
    expect(mockDeleteCart).toHaveBeenCalledWith('uid-1');
    // Firebase Auth account is deleted.
    expect(mockAuth().deleteUser).toHaveBeenCalledWith('uid-1');
  });

  it('deletes order documents in a batch before removing the profile', async () => {
    const { batchDelete, batchCommit, userDocDelete } = deleteHarness({
      ongoingOrders: false,
      orderDocs: 2,
    });

    await deleteUserProfile('uid-1');

    expect(batchDelete).toHaveBeenCalledTimes(2);
    expect(batchCommit).toHaveBeenCalled();
    expect(userDocDelete).toHaveBeenCalled();
  });

  it('cleans up session and cart even when there are no order documents', async () => {
    deleteHarness({ ongoingOrders: false });

    await deleteUserProfile('uid-1');

    expect(mockDeleteSession).toHaveBeenCalledWith('uid-1');
    expect(mockDeleteCart).toHaveBeenCalledWith('uid-1');
  });

  it('blocks deletion while the user has ongoing orders', async () => {
    const { userDocDelete } = deleteHarness({ ongoingOrders: true });

    await expect(deleteUserProfile('uid-1')).rejects.toThrow('ongoing orders');

    expect(userDocDelete).not.toHaveBeenCalled();
    expect(mockDeleteSession).not.toHaveBeenCalled();
    expect(mockDeleteCart).not.toHaveBeenCalled();
  });
});
