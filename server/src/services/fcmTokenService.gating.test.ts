import type { UserDocument } from '../types/user';
import {
  getTokenRecordsByUid,
  registerToken,
  removeToken,
  setNotificationsEnabled,
  uniqueTokenRecords,
} from './fcmTokenService';

jest.mock('firebase-admin/firestore', () => ({
  FieldValue: { serverTimestamp: () => 'SERVER_TIMESTAMP' },
}));

jest.mock('../config/firebase', () => ({ getCanteenFirestore: jest.fn() }));

import { getCanteenFirestore } from '../config/firebase';

const mockGetStore = jest.mocked(getCanteenFirestore);

interface MockDoc {
  exists: boolean;
  data: () => UserDocument | undefined;
}

function makeDoc(
  data: Partial<UserDocument> | undefined,
  exists = true,
): MockDoc {
  return { exists, data: () => data as UserDocument };
}

function makeStore(collectionHandlers: Record<string, unknown>): {
  collection: jest.Mock;
  doc: jest.Mock;
} {
  const doc = jest.fn((id: string) => {
    const handler = collectionHandlers[id] as {
      get: () => Promise<MockDoc>;
      set?: (data: Record<string, unknown>, options?: unknown) => Promise<void>;
    };
    return handler;
  });
  const collection = jest.fn(() => ({ doc }));
  mockGetStore.mockReturnValue({ collection } as never);
  return { collection, doc };
}

describe('getTokenRecordsByUid notification preference gating', () => {
  it('returns tokens when notifications are enabled (or unset)', async () => {
    const { doc, collection } = makeStore({
      'user-1': {
        get: () =>
          Promise.resolve(
            makeDoc({
              notificationTokens: [
                { kind: 'web', token: 'tok-a', registeredAt: 't' },
              ],
            }),
          ),
      },
    });
    await expect(getTokenRecordsByUid('user-1')).resolves.toEqual([
      { kind: 'web', token: 'tok-a', registeredAt: 't' },
    ]);
    expect(collection).toHaveBeenCalledWith('users');
    expect(doc).toHaveBeenCalledWith('user-1');
  });

  it('returns [] when the user has disabled notifications', async () => {
    makeStore({
      'user-1': {
        get: () =>
          Promise.resolve(
            makeDoc({
              notificationsEnabled: false,
              notificationTokens: [
                { kind: 'web', token: 'tok-a', registeredAt: 't' },
              ],
            }),
          ),
      },
    });
    await expect(getTokenRecordsByUid('user-1')).resolves.toEqual([]);
  });
});

describe('setNotificationsEnabled', () => {
  it('persists the preference with a merge write to users/{uid}', async () => {
    const set = jest.fn().mockResolvedValue(undefined);
    let capturedCollection: unknown;
    let capturedId: unknown;
    mockGetStore.mockReturnValue({
      collection: (name: string) => {
        capturedCollection = name;
        return {
          doc: (id: string) => {
            capturedId = id;
            return { set };
          },
        };
      },
    } as never);

    await setNotificationsEnabled('user-1', false);

    expect(capturedCollection).toBe('users');
    expect(capturedId).toBe('user-1');
    expect(set).toHaveBeenCalledWith(
      { notificationsEnabled: false },
      { merge: true },
    );
  });
});

describe('uniqueTokenRecords', () => {
  it('dedupes tokens preferring the newest registration', () => {
    const result = uniqueTokenRecords([
      { kind: 'web', token: 'a', registeredAt: '1' },
      { kind: 'web', token: 'a', registeredAt: '2' },
      { kind: 'web', token: 'b', registeredAt: '3' },
    ]);
    expect(result.map((token) => token.token)).toEqual(['a', 'b']);
  });
});

describe('registerToken and removeToken atomicity', () => {
  type Tx = {
    get: jest.Mock;
    update: jest.Mock;
  };

  function makeTransactionalStore(
    docData: Partial<UserDocument> | undefined,
    exists = true,
  ): { tx: Tx; runTransaction: jest.Mock } {
    const reference = {
      exists,
      data: () => docData,
      // The real implementation calls tx.get(ref) inside the transaction — the
      // same reference object it built via collection().doc(uid).
      ref: jest.fn(),
    };
    const tx: Tx = {
      get: jest.fn().mockResolvedValue(reference),
      update: jest.fn(),
    };
    const runTransaction = jest.fn(async (fn: (t: Tx) => Promise<void>) => {
      await fn(tx);
    });
    const doc = jest.fn(() => ({ get: tx.get, update: tx.update }));
    const collection = jest.fn(() => ({ doc }));
    mockGetStore.mockReturnValue({ collection, runTransaction } as never);
    return { tx, runTransaction };
  }

  it('runs registerToken inside a transaction (read-modify-write must not clobber a concurrent remove)', async () => {
    const { tx, runTransaction } = makeTransactionalStore({
      notificationTokens: [{ kind: 'web', token: 'old', registeredAt: '1' }],
    });

    await registerToken('existing-user', 'fresh', 'web');

    expect(runTransaction).toHaveBeenCalledTimes(1);
    expect(tx.get).toHaveBeenCalledTimes(1);
    const payload = tx.update.mock.calls[0][1] as {
      notificationTokens: Array<{ token: string }>;
    };
    expect(payload.notificationTokens.map((entry) => entry.token)).toEqual([
      'old',
      'fresh',
    ]);
  });

  it('runs removeToken inside a transaction so a just-registered token survives', async () => {
    const { tx, runTransaction } = makeTransactionalStore({
      notificationTokens: [
        { kind: 'web', token: 'old', registeredAt: '1' },
        { kind: 'web', token: 'fresh', registeredAt: '2' },
      ],
    });

    await removeToken('existing-user', 'old');

    expect(runTransaction).toHaveBeenCalledTimes(1);
    const payload = tx.update.mock.calls[0][1] as {
      notificationTokens: Array<{ token: string }>;
    };
    expect(payload.notificationTokens.map((entry) => entry.token)).toEqual([
      'fresh',
    ]);
  });
});
