import { Platform } from 'react-native';

import type { MenuItem, MenuCategory } from '../types';
import {
  realtimeMenuSupported,
  subscribeRemoteMenu,
  subscribeRemoteMenuCategories,
} from './menuRealtime';

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

type SnapshotHandler = (snapshot: {
  docs: Array<{ id: string; data: () => unknown }>;
}) => void;

const stopSpy = jest.fn();
let capturedNext: SnapshotHandler = () => {};
let capturedError: (() => void) | undefined;

const mockGetFirebaseFirestore = jest.fn(() => ({ fakeDb: true }));
const mockCollection = jest.fn((..._args: unknown[]) => ({ ref: true }));
const mockOrderBy = jest.fn((..._args: unknown[]) => ({ order: true }));
const mockQuery = jest.fn((...args: unknown[]) => args[0]);
const mockOnSnapshot = jest.fn((...args: unknown[]) => {
  capturedNext = args[1] as SnapshotHandler;
  capturedError = args[2] as (() => void) | undefined;
  return stopSpy;
});

jest.mock('firebase/firestore', () => ({
  collection: (...args: unknown[]) => mockCollection(...args),
  orderBy: (...args: unknown[]) => mockOrderBy(...args),
  query: (...args: unknown[]) => mockQuery(...args),
  onSnapshot: (...args: unknown[]) => mockOnSnapshot(...args),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseFirestore: () => mockGetFirebaseFirestore(),
}));

const RECORD = {
  categoryId: 'snacks',
  name: 'Pakora',
  description: 'Fresh fried.',
  price: 45,
  imageUrl: null,
  isAvailable: true,
  minQuantity: null,
  maxQuantity: 30,
  branchId: 'everest-hq',
  createdAt: 1,
  updatedAt: 2,
};

describe('menuRealtime', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    Platform.OS = 'web';
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it('is supported on web when remote sync is on', () => {
    expect(realtimeMenuSupported()).toBe(true);
  });

  it('delivers mapped items and strips internal record fields', () => {
    const seen: MenuItem[][] = [];
    subscribeRemoteMenu((items) => seen.push(items));

    expect(mockGetFirebaseFirestore).toHaveBeenCalled();
    expect(mockCollection).toHaveBeenCalledWith({ fakeDb: true }, 'menuItems');
    expect(mockOrderBy).toHaveBeenCalledWith('createdAt', 'asc');

    capturedNext({
      docs: [
        { id: 'lunch-veg-biryani', data: () => RECORD },
        { id: 'broken-doc', data: () => ({ name: 'incomplete' }) },
      ],
    });

    expect(seen).toHaveLength(1);
    expect(seen[0]).toStrictEqual([
      {
        id: 'lunch-veg-biryani',
        categoryId: 'snacks',
        name: 'Pakora',
        description: 'Fresh fried.',
        price: 45,
        imageUrl: null,
        isAvailable: true,
        minQuantity: null,
        maxQuantity: 30,
      },
    ]);
  });

  it('defaults a legacy doc without maxQuantity to the 20-unit ceiling', () => {
    const seen: MenuItem[][] = [];
    subscribeRemoteMenu((items) => seen.push(items));

    capturedNext({
      docs: [
        {
          id: 'legacy-item',
          data: () => ({ ...RECORD, maxQuantity: undefined }),
        },
      ],
    });

    const [first] = seen ?? [];
    const [legacy] = first ?? [];

    expect(legacy?.maxQuantity).toBe(20);
  });

  it('passes unsubscribe through and surfaces errors to the fallback hook', () => {
    const onError = jest.fn();
    const unsubscribe = subscribeRemoteMenu(jest.fn(), onError);

    expect(unsubscribe).toBe(stopSpy);

    capturedError?.();
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('delivers mapped categories and falls back to the default emoji', () => {
    const seen: MenuCategory[][] = [];
    const unsubscribe = subscribeRemoteMenuCategories((categories) =>
      seen.push(categories),
    );

    expect(unsubscribe).toBe(stopSpy);
    expect(mockCollection).toHaveBeenCalledWith(
      { fakeDb: true },
      'menuCategories',
    );
    expect(mockOrderBy).toHaveBeenCalledWith('createdAt', 'asc');

    capturedNext({
      docs: [
        {
          id: 'custom-123',
          data: () => ({ label: 'Desserts', emoji: '🍩', isDefault: false }),
        },
        { id: 'custom-456', data: () => ({ label: 'No emoji' }) },
        { id: 'broken-doc', data: () => ({ price: 5 }) },
      ],
    });

    expect(seen).toHaveLength(1);
    expect(seen[0]).toStrictEqual([
      { id: 'custom-123', label: 'Desserts', emoji: '🍩', isDefault: false },
      { id: 'custom-456', label: 'No emoji', emoji: '🍽️', isDefault: false },
    ]);
  });

  it('surfaces category subscription errors to the fallback hook', () => {
    const onError = jest.fn();
    subscribeRemoteMenuCategories(jest.fn(), onError);

    capturedError?.();
    expect(onError).toHaveBeenCalledTimes(1);
  });
});
