import { ValidationError } from './menuService';
import {
  __resetCanteenStatusForTests,
  getCanteenStatus,
  setCanteenStatus,
  validateCanteenStatus,
} from './canteenStatusService';
import { onCanteenStatusChange } from './canteenStatusEvents';
import { getCanteenFirestore } from '../config/firebase';
import type { CanteenStatus } from '../types/menu';

jest.mock('../config/firebase', () => ({
  ensureFirebaseAdminApp: jest.fn(),
  getCanteenFirestore: jest.fn(),
}));

const mockGetCanteenFirestore = jest.mocked(getCanteenFirestore);

function makeStore(snapshotData: unknown) {
  const calls: Array<{ name: string; id: string }> = [];
  const get = jest.fn().mockResolvedValue({
    data: () => snapshotData,
  });
  const set = jest.fn().mockResolvedValue(undefined);
  mockGetCanteenFirestore.mockReturnValue({
    collection: jest.fn((name: string) => {
      return {
        doc: (id: string) => {
          calls.push({ name, id });
          return { get, set };
        },
      };
    }),
  } as never);
  return { get, set, calls };
}

function expectStatusDoc(
  store: ReturnType<typeof makeStore>,
  name: string,
  id: string,
): void {
  expect(store.calls[0]).toEqual({ name, id });
}

describe('validateCanteenStatus', () => {
  it('accepts open and paused', () => {
    expect(() => validateCanteenStatus('open')).not.toThrow();
    expect(() => validateCanteenStatus('paused')).not.toThrow();
  });

  it.each(['closed', 7, undefined, null])(
    'rejects %p with a ValidationError',
    (value) => {
      expect(() => validateCanteenStatus(value as never)).toThrow(
        ValidationError,
      );
    },
  );
});

describe('canteenStatusService in-memory', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.MENU_STORE = 'inmemory';
    __resetCanteenStatusForTests();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('defaults to open', async () => {
    await expect(getCanteenStatus()).resolves.toBe('open');
  });

  it('persists a set value and emits a status change event', async () => {
    const seen: CanteenStatus[] = [];
    const unsubscribe = onCanteenStatusChange((status) => seen.push(status));

    await expect(setCanteenStatus('paused')).resolves.toBe('paused');
    await expect(getCanteenStatus()).resolves.toBe('paused');

    unsubscribe();
    expect(seen).toEqual(['paused']);
  });

  it('emits no event when polling does not change the status', async () => {
    await expect(getCanteenStatus()).resolves.toBe('open');
  });
});

describe('canteenStatusService firestore', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.MENU_STORE = 'firestore';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('reads a paused status from the config/serviceStatus doc', async () => {
    const store = makeStore({ status: 'paused' });

    await expect(getCanteenStatus()).resolves.toBe('paused');
    expectStatusDoc(store, 'config', 'serviceStatus');
  });

  it('defaults unknown stored statuses to open', async () => {
    makeStore({ status: 'closed' });
    await expect(getCanteenStatus()).resolves.toBe('open');

    makeStore(undefined);
    await expect(getCanteenStatus()).resolves.toBe('open');
  });

  it('writes the status with a merge and emits a change event', async () => {
    const { set } = makeStore({ status: 'open' });
    const seen: CanteenStatus[] = [];
    const unsubscribe = onCanteenStatusChange((status) => seen.push(status));

    await expect(setCanteenStatus('paused')).resolves.toBe('paused');

    expect(set).toHaveBeenCalledWith(
      { status: 'paused', updatedAt: expect.any(Number) },
      { merge: true },
    );
    unsubscribe();
    expect(seen).toEqual(['paused']);
  });
});
