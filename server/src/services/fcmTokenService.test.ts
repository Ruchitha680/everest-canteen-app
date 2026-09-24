import type { UserDocument } from '../types/user';
import type { NotificationTokenRecord } from '../types/notification';
import { getCanteenFirestore } from '../config/firebase';
import {
  getChefUserRecords,
  getTokenRecordsByUid,
  isFcmDeliverable,
  readTokenRecords,
  registerToken,
  removeToken,
  removeTokenFromAllUsers,
} from './fcmTokenService';

jest.mock('../config/firebase', () => ({ getCanteenFirestore: jest.fn() }));
jest.mock('../config/env', () => ({ getChefEmail: () => mockGetChefEmail() }));

const mockGetCanteenFirestore = jest.mocked(getCanteenFirestore);
const mockGetChefEmail = jest.fn();

const web = (token: string, registeredAt = 't'): NotificationTokenRecord => ({
  kind: 'web',
  token,
  registeredAt,
});

beforeEach(() => {
  mockGetCanteenFirestore.mockReset();
  mockGetChefEmail.mockReset().mockReturnValue('chef@everest.engineering');
});

describe('readTokenRecords', () => {
  it('keeps well-formed web/fcm/expo records and drops junk', () => {
    const records = readTokenRecords({
      notificationTokens: [
        web('a'),
        { kind: 'fcm', token: 'b', registeredAt: 't2' },
        { kind: 'expo', token: 'c', registeredAt: 't3' },
        null,
        { kind: 'sms', token: 'd', registeredAt: 't4' },
        { kind: 'web', token: '' },
        { kind: 'web', token: 42 },
      ],
      fcmTokens: [],
    } as Pick<UserDocument, 'fcmTokens' | 'notificationTokens'>);

    expect(records.map((r) => r.token)).toEqual(['a', 'b', 'c']);
  });

  it('reads legacy flat-string fcmTokens as web records', () => {
    const records = readTokenRecords({
      notificationTokens: [],
      fcmTokens: ['legacy-1', 'legacy-2', ''],
    });

    expect(records).toEqual([
      { kind: 'web', token: 'legacy-1', registeredAt: '' },
      { kind: 'web', token: 'legacy-2', registeredAt: '' },
    ]);
  });

  it('dedupes across new and legacy sources keeping one record per token', () => {
    const records = readTokenRecords({
      notificationTokens: [web('dup', 'old')],
      fcmTokens: ['dup', 'only-legacy'],
    });

    expect(records.map((r) => r.token)).toEqual(['dup', 'only-legacy']);
  });
});

describe('isFcmDeliverable', () => {
  it('delivers web and fcm records over FCM, not expo', () => {
    expect(
      isFcmDeliverable({ kind: 'web', token: 'a', registeredAt: '' }),
    ).toBe(true);
    expect(
      isFcmDeliverable({ kind: 'fcm', token: 'b', registeredAt: '' }),
    ).toBe(true);
    expect(
      isFcmDeliverable({ kind: 'expo', token: 'c', registeredAt: '' }),
    ).toBe(false);
  });
});

describe('getTokenRecordsByUid', () => {
  it('returns [] when the user document does not exist', async () => {
    mockGetCanteenFirestore.mockReturnValue({
      collection: () => ({
        doc: () => ({ get: async () => ({ exists: false }) }),
      }),
    } as never);

    await expect(getTokenRecordsByUid('ghost')).resolves.toEqual([]);
  });

  it('returns the stored records for a normal user', async () => {
    const docUser = jest.fn(() => ({
      get: async () => ({
        exists: true,
        data: () => ({ notificationTokens: [web('tok-a')], fcmTokens: [] }),
      }),
    }));
    const collection = jest.fn(() => ({ doc: docUser }));
    mockGetCanteenFirestore.mockReturnValue({ collection } as never);

    await expect(getTokenRecordsByUid('user-1')).resolves.toEqual([
      web('tok-a'),
    ]);
    expect(collection).toHaveBeenCalledWith('users');
    expect(docUser).toHaveBeenCalledWith('user-1');
  });
});

describe('registerToken', () => {
  type Tx = { get: jest.Mock; update: jest.Mock };

  function makeTransactionalStore(
    docData: Partial<UserDocument> | undefined,
    exists = true,
  ): { tx: Tx; runTransaction: jest.Mock } {
    const reference = { exists, data: () => docData };
    const tx: Tx = {
      get: jest.fn().mockResolvedValue(reference),
      update: jest.fn(),
    };
    const runTransaction = jest.fn(async (fn: (t: Tx) => Promise<void>) => {
      await fn(tx);
    });
    const doc = jest.fn(() => ({ get: tx.get, update: tx.update }));
    const collection = jest.fn(() => ({ doc }));
    mockGetCanteenFirestore.mockReturnValue({
      collection,
      runTransaction,
    } as never);
    return { tx, runTransaction };
  }

  it('throws when the user does not exist', async () => {
    makeTransactionalStore(undefined, false);

    await expect(registerToken('ghost', 'tok', 'web')).rejects.toThrow(
      'User ghost not found',
    );
  });

  it('appends a fresh token to the existing list', async () => {
    const { tx } = makeTransactionalStore({
      notificationTokens: [web('old')],
    });

    await registerToken('user-1', 'fresh', 'web');

    const payload = tx.update.mock.calls[0][1] as {
      notificationTokens: Array<{ token: string }>;
    };
    expect(payload.notificationTokens.map((t) => t.token)).toEqual([
      'old',
      'fresh',
    ]);
  });

  it('evicts the oldest token once the cap is reached', async () => {
    const existing = Array.from({ length: 8 }, (_, i) => web(`tok-${i}`));
    const { tx } = makeTransactionalStore({ notificationTokens: existing });

    await registerToken('user-1', 'tok-fresh', 'web');

    const payload = tx.update.mock.calls[0][1] as {
      notificationTokens: Array<{ token: string }>;
    };
    expect(payload.notificationTokens).toHaveLength(8);
    expect(payload.notificationTokens.map((t) => t.token)).toEqual([
      'tok-1',
      'tok-2',
      'tok-3',
      'tok-4',
      'tok-5',
      'tok-6',
      'tok-7',
      'tok-fresh',
    ]);
  });

  it('drops the re-registered token from the legacy fcmTokens list', async () => {
    const { tx } = makeTransactionalStore({
      notificationTokens: [web('old')],
      fcmTokens: ['old', 'legacy'],
    });

    await registerToken('user-1', 'old', 'web');

    const payload = tx.update.mock.calls[0][1] as {
      notificationTokens: Array<{ token: string }>;
      fcmTokens?: string[];
    };
    expect(payload.fcmTokens).toEqual(['legacy']);
  });

  it('leaves the legacy list untouched when the new token was never legacy', async () => {
    const { tx } = makeTransactionalStore({
      notificationTokens: [web('old')],
      fcmTokens: ['legacy'],
    });

    await registerToken('user-1', 'fresh', 'expo');

    const payload = tx.update.mock.calls[0][1] as {
      fcmTokens?: string[];
    };
    expect(payload.fcmTokens).toBeUndefined();
  });
});

describe('removeToken', () => {
  type Tx = { get: jest.Mock; update: jest.Mock };

  function makeTransactionalStore(
    docData: Partial<UserDocument> | undefined,
    exists = true,
  ): { tx: Tx } {
    const reference = { exists, data: () => docData };
    const tx: Tx = {
      get: jest.fn().mockResolvedValue(reference),
      update: jest.fn(),
    };
    const runTransaction = jest.fn(async (fn: (t: Tx) => Promise<void>) => {
      await fn(tx);
    });
    mockGetCanteenFirestore.mockReturnValue({
      collection: () => ({ doc: () => ({ get: tx.get, update: tx.update }) }),
      runTransaction,
    } as never);
    return { tx };
  }

  it('is a no-op when the user does not exist', async () => {
    const { tx } = makeTransactionalStore(undefined, false);

    await expect(removeToken('ghost', 'tok')).resolves.toBeUndefined();
    expect(tx.update).not.toHaveBeenCalled();
  });

  it('removes just the matching token', async () => {
    const { tx } = makeTransactionalStore({
      notificationTokens: [web('old'), web('fresh')],
    });

    await removeToken('user-1', 'old');

    const payload = tx.update.mock.calls[0][1] as {
      notificationTokens: Array<{ token: string }>;
    };
    expect(payload.notificationTokens.map((t) => t.token)).toEqual(['fresh']);
  });
});

describe('getChefUserRecords', () => {
  interface UserStub {
    id: string;
    data: Partial<UserDocument>;
  }

  function makeChefStore(
    roleDocs: UserStub[] = [],
    emailDocs: UserStub[] = [],
    roleThrows = false,
  ): { collection: jest.Mock; whereGet: jest.Mock; limitGet: jest.Mock } {
    const whereGet = jest.fn(async () => {
      if (roleThrows) {
        throw new Error('firestore exploded');
      }
      return {
        empty: roleDocs.length === 0,
        docs: roleDocs.map((d) => ({ id: d.id, data: () => d.data })),
      };
    });
    const limitGet = jest.fn(async () => ({
      empty: emailDocs.length === 0,
      docs: emailDocs.map((d) => ({ id: d.id, data: () => d.data })),
    }));
    const collection = jest.fn(() => ({
      where: jest.fn(() => ({
        get: whereGet,
        limit: jest.fn(() => ({ get: limitGet })),
      })),
    }));
    mockGetCanteenFirestore.mockReturnValue({ collection } as never);
    return { collection, whereGet, limitGet };
  }

  it('maps role=chef users to uid/records and skips opted-out chefs', async () => {
    makeChefStore([
      {
        id: 'chef-1',
        data: { notificationsEnabled: false, notificationTokens: [web('off')] },
      },
      { id: 'chef-2', data: { notificationTokens: [web('on')] } },
    ]);

    const chefs = await getChefUserRecords();

    expect(chefs).toEqual([{ uid: 'chef-2', records: [web('on')] }]);
  });

  it('falls back to the chef email lookup when no chef role exists', async () => {
    const store = makeChefStore(
      [],
      [{ id: 'chef-1', data: { notificationTokens: [web('by-email')] } }],
    );

    const chefs = await getChefUserRecords();

    expect(mockGetChefEmail).toHaveBeenCalled();
    expect(store.limitGet).toHaveBeenCalled();
    expect(store.collection).toHaveBeenCalledWith('users');
    expect(chefs).toEqual([{ uid: 'chef-1', records: [web('by-email')] }]);
  });

  it('warns and returns [] when no chef can be found', async () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    makeChefStore([], []);

    await expect(getChefUserRecords()).resolves.toEqual([]);
    expect(warn).toHaveBeenCalledWith(
      '[Notification] No Chef profiles found to notify',
    );
    warn.mockRestore();
  });

  it('swallows store failures with a logged error', async () => {
    const error = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    makeChefStore([], [], true);

    await expect(getChefUserRecords()).resolves.toEqual([]);
    expect(error).toHaveBeenCalledWith(
      '[Notification] Chef token lookup failed:',
      expect.any(Error),
    );
    error.mockRestore();
  });
});

describe('removeTokenFromAllUsers', () => {
  interface AllUsersStub {
    id: string;
    data: Partial<UserDocument>;
    txData?: () => Partial<UserDocument> | undefined;
    txExists?: boolean;
  }

  function makeAllUsersStore(docs: AllUsersStub[]): {
    collectionGet: jest.Mock;
    runTransaction: jest.Mock;
    txUpdates: jest.Mock[];
  } {
    const freshState = new Map<
      string,
      { exists: boolean; data?: Partial<UserDocument> }
    >();
    for (const doc of docs) {
      freshState.set(doc.id, {
        exists: doc.txExists ?? true,
        data: doc.txData?.() ?? doc.data,
      });
    }
    const txUpdates: jest.Mock[] = [];
    const collectionGet = jest.fn(async () => ({
      empty: docs.length === 0,
      docs: docs.map((d) => ({
        id: d.id,
        ref: { id: d.id },
        data: () => d.data,
      })),
    }));
    const runTransaction = jest.fn(
      async (fn: (tx: unknown) => Promise<void>) => {
        const update = jest.fn();
        const get = jest.fn(async (ref: { id: string }) => {
          const entry = freshState.get(ref.id);
          if (!entry) {
            return { exists: false };
          }
          return { exists: entry.exists, data: () => entry.data };
        });
        const tx = { get, update };
        txUpdates.push(update);
        await fn(tx);
      },
    );
    mockGetCanteenFirestore.mockReturnValue({
      collection: () => ({ get: collectionGet }),
      runTransaction,
    } as never);
    return { collectionGet, runTransaction, txUpdates };
  }

  it('skips users who do not hold the token (no transactions)', async () => {
    const store = makeAllUsersStore([
      { id: 'user-a', data: { notificationTokens: [web('other')] } },
    ]);

    await removeTokenFromAllUsers('stale-token');

    expect(store.collectionGet).toHaveBeenCalled();
    expect(store.runTransaction).not.toHaveBeenCalled();
  });

  it('removes the token transactionally from each holder', async () => {
    const store = makeAllUsersStore([
      {
        id: 'user-a',
        data: { notificationTokens: [web('stale'), web('keep')] },
      },
      { id: 'user-b', data: { notificationTokens: [web('stale')] } },
    ]);

    await removeTokenFromAllUsers('stale');

    expect(store.runTransaction).toHaveBeenCalledTimes(2);
    for (const update of store.txUpdates) {
      const payload = update.mock.calls[0][1] as {
        notificationTokens: Array<{ token: string }>;
      };
      expect(payload.notificationTokens.map((t) => t.token)).not.toContain(
        'stale',
      );
    }
  });

  it('does not update when the document disappears before the transaction', async () => {
    const store = makeAllUsersStore([
      {
        id: 'user-a',
        data: { notificationTokens: [web('stale')] },
        txExists: false,
      },
    ]);

    await removeTokenFromAllUsers('stale');

    expect(store.runTransaction).toHaveBeenCalledTimes(1);
    expect(store.txUpdates[0]).not.toHaveBeenCalled();
  });
});
