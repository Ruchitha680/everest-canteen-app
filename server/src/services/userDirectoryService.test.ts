jest.mock('firebase-admin/app', () => ({
  getApp: jest.fn(),
  getApps: jest.fn(() => [{}]),
  initializeApp: jest.fn(),
}));

const mockSnapshotGet = jest.fn();

interface QueryCapture {
  collectionId?: string;
  whereArgs?: unknown[];
  limitValue?: number;
}

const capturedQuery: QueryCapture = {};

jest.mock('firebase-admin/firestore', () => ({
  getFirestore: () => ({
    collection: (collectionId: string) => {
      capturedQuery.collectionId = collectionId;
      return {
        where: (...whereArgs: unknown[]) => {
          capturedQuery.whereArgs = whereArgs;
          return {
            limit: (limitValue: number) => {
              capturedQuery.limitValue = limitValue;
              return { get: mockSnapshotGet };
            },
          };
        },
      };
    },
  }),
}));

import { userDocumentExists } from './userDirectoryService';

describe('userDirectoryService.userDocumentExists', () => {
  beforeEach(() => {
    mockSnapshotGet.mockReset();
  });

  it('queries the users collection by exact lowercased email with a limit of 1', async () => {
    mockSnapshotGet.mockResolvedValue({ empty: false });

    await expect(userDocumentExists('alice@everest.engineering')).resolves.toBe(
      true,
    );

    expect(capturedQuery.collectionId).toBe('users');
    expect(capturedQuery.whereArgs).toStrictEqual([
      'email',
      '==',
      'alice@everest.engineering',
    ]);
    expect(capturedQuery.limitValue).toBe(1);
  });

  it('answers false when no profile document matches', async () => {
    mockSnapshotGet.mockResolvedValue({ empty: true });

    await expect(
      userDocumentExists('nobody@everest.engineering'),
    ).resolves.toBe(false);
  });

  it('propagates unexpected Firestore failures', async () => {
    mockSnapshotGet.mockRejectedValue(new Error('quota exceeded'));

    await expect(
      userDocumentExists('alice@everest.engineering'),
    ).rejects.toThrow('quota exceeded');
  });
});
