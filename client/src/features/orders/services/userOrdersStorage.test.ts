import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OrderSummary } from '../types';
import {
  USER_ORDERS_STORAGE_KEY,
  USER_ORDER_COUNTS_STORAGE_KEY,
  USER_ORDERS_UID_STORAGE_KEY,
  clearUserOrders,
  loadUserOrderCounts,
  loadUserOrders,
  optimisticallySetUserOrderStatus,
  saveUserOrders,
  subscribeToUserOrders,
} from './userOrdersStorage';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

jest.mock('../../menu/services/menuApi', () => ({
  remoteSyncEnabled: jest.fn(() => true),
}));

import { remoteSyncEnabled } from '../../menu/services/menuApi';

const mockRemoteSyncEnabled = remoteSyncEnabled as jest.MockedFunction<
  typeof remoteSyncEnabled
>;

const mockSubscribeOrders = jest.fn((..._args: unknown[]) => jest.fn());

jest.mock('./orderRealtime', () => ({
  subscribeRemoteUserOrders: (...args: unknown[]) =>
    mockSubscribeOrders(...args),
}));

const mockCurrentUser: { uid: string | null } = { uid: 'user-1' };

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({ currentUser: mockCurrentUser }),
}));

const mockGetItem = AsyncStorage.getItem as jest.Mock;
const mockSetItem = AsyncStorage.setItem as jest.Mock;
const mockRemoveItem = AsyncStorage.removeItem as jest.Mock;

let store: Record<string, string | null>;

const ORDER_CONFIRMED: OrderSummary = {
  orderId: 'ORD-1111',
  uid: 'user-1',
  status: 'Confirmed',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [],
  amountPaise: 2000,
  currency: 'INR',
};

const ORDER_DONE: OrderSummary = {
  ...ORDER_CONFIRMED,
  orderId: 'ORD-2222',
  status: 'Done',
};

function storedOrders(): OrderSummary[] | null {
  const raw = store[USER_ORDERS_STORAGE_KEY];
  return raw === undefined || raw === null
    ? null
    : (JSON.parse(raw) as OrderSummary[]);
}

beforeEach(() => {
  jest.clearAllMocks();
  store = {};
  mockCurrentUser.uid = 'user-1';
  mockRemoteSyncEnabled.mockReturnValue(true);
  mockGetItem.mockImplementation(async (key: string) => store[key] ?? null);
  mockSetItem.mockImplementation(async (key: string, value: string) => {
    store[key] = value;
  });
  mockRemoveItem.mockImplementation(async (key: string) => {
    delete store[key];
  });
});

describe('optimisticallySetUserOrderStatus', () => {
  it('rewrites only the matching order and leaves the rest untouched', async () => {
    const other = { ...ORDER_CONFIRMED, orderId: 'ORD-9999' };
    store[USER_ORDERS_UID_STORAGE_KEY] = 'user-1';
    store[USER_ORDERS_STORAGE_KEY] = JSON.stringify([ORDER_CONFIRMED, other]);

    await optimisticallySetUserOrderStatus('ORD-1111', 'Cancelled');

    expect(storedOrders()).toStrictEqual([
      { ...ORDER_CONFIRMED, status: 'Cancelled' },
      other,
    ]);
  });

  it('no-ops when the order is not cached, leaving the server authoritative', async () => {
    store[USER_ORDERS_UID_STORAGE_KEY] = 'user-1';
    store[USER_ORDERS_STORAGE_KEY] = JSON.stringify([ORDER_CONFIRMED]);

    await optimisticallySetUserOrderStatus('ORD-404', 'Cancelled');

    expect(mockSetItem).not.toHaveBeenCalledWith(
      USER_ORDERS_STORAGE_KEY,
      expect.anything(),
    );
  });

  it('no-ops when nothing is cached', async () => {
    store[USER_ORDERS_UID_STORAGE_KEY] = 'user-1';

    await optimisticallySetUserOrderStatus('ORD-1111', 'Cancelled');

    expect(mockSetItem).not.toHaveBeenCalledWith(
      USER_ORDERS_STORAGE_KEY,
      expect.anything(),
    );
  });
});

describe('loadUserOrders / saveUserOrders', () => {
  it('adopts an existing cache when no uid marker is stored yet', async () => {
    store[USER_ORDERS_STORAGE_KEY] = JSON.stringify([ORDER_CONFIRMED]);

    await expect(loadUserOrders()).resolves.toStrictEqual([ORDER_CONFIRMED]);
    expect(store[USER_ORDERS_UID_STORAGE_KEY]).toBe('user-1');
  });

  it('returns null when nothing is stored', async () => {
    await expect(loadUserOrders()).resolves.toBeNull();
  });

  it('round-trips a stored order list', async () => {
    store[USER_ORDERS_UID_STORAGE_KEY] = 'user-1';
    store[USER_ORDERS_STORAGE_KEY] = JSON.stringify([ORDER_CONFIRMED]);

    await expect(loadUserOrders()).resolves.toStrictEqual([ORDER_CONFIRMED]);

    await saveUserOrders([ORDER_DONE]);
    expect(storedOrders()).toStrictEqual([ORDER_DONE]);
  });

  it('returns null for corrupt or malformed values', async () => {
    store[USER_ORDERS_UID_STORAGE_KEY] = 'user-1';
    store[USER_ORDERS_STORAGE_KEY] = '{not-json';
    await expect(loadUserOrders()).resolves.toBeNull();

    store[USER_ORDERS_STORAGE_KEY] = JSON.stringify('orders');
    await expect(loadUserOrders()).resolves.toBeNull();
  });

  it('drops the cached orders when the marker belongs to another user', async () => {
    store[USER_ORDERS_UID_STORAGE_KEY] = 'user-old';
    store[USER_ORDERS_STORAGE_KEY] = JSON.stringify([ORDER_CONFIRMED]);
    store[USER_ORDER_COUNTS_STORAGE_KEY] = JSON.stringify({
      ongoing: 1,
      delivered: 0,
    });

    await expect(loadUserOrders()).resolves.toBeNull();
    expect(store[USER_ORDERS_STORAGE_KEY]).toBeUndefined();
    expect(store[USER_ORDER_COUNTS_STORAGE_KEY]).toBeUndefined();
    expect(store[USER_ORDERS_UID_STORAGE_KEY]).toBe('user-1');
  });

  it('does not expose a cache to a signed-out user', async () => {
    mockCurrentUser.uid = null;
    store[USER_ORDERS_UID_STORAGE_KEY] = 'user-1';
    store[USER_ORDERS_STORAGE_KEY] = JSON.stringify([ORDER_CONFIRMED]);

    await expect(loadUserOrders()).resolves.toBeNull();
    expect(store[USER_ORDERS_STORAGE_KEY]).toBe(
      JSON.stringify([ORDER_CONFIRMED]),
    );
  });

  it('does not write orders while signed out', async () => {
    mockCurrentUser.uid = null;

    await saveUserOrders([ORDER_DONE]);

    expect(mockSetItem).not.toHaveBeenCalledWith(
      USER_ORDERS_STORAGE_KEY,
      expect.anything(),
    );
  });
});

describe('order counts storage', () => {
  const COUNTS = { ongoing: 3, delivered: 4 };

  it('round-trips the counts stored beside the list', async () => {
    store[USER_ORDERS_UID_STORAGE_KEY] = 'user-1';
    store[USER_ORDER_COUNTS_STORAGE_KEY] = JSON.stringify(COUNTS);

    await expect(loadUserOrderCounts()).resolves.toStrictEqual(COUNTS);
  });

  it('returns null for missing or malformed counts', async () => {
    store[USER_ORDERS_UID_STORAGE_KEY] = 'user-1';
    await expect(loadUserOrderCounts()).resolves.toBeNull();

    store[USER_ORDER_COUNTS_STORAGE_KEY] = JSON.stringify({ ongoing: '3' });
    await expect(loadUserOrderCounts()).resolves.toBeNull();

    store[USER_ORDER_COUNTS_STORAGE_KEY] = '{not-json';
    await expect(loadUserOrderCounts()).resolves.toBeNull();
  });

  it('stores counts alongside the order list', async () => {
    await saveUserOrders([ORDER_DONE], COUNTS);

    expect(store[USER_ORDER_COUNTS_STORAGE_KEY]).toBe(JSON.stringify(COUNTS));
  });

  it('drops the counts when a complete list is cached', async () => {
    const AsyncStorage = jest.requireMock(
      '@react-native-async-storage/async-storage',
    ) as {
      getItem: jest.Mock;
      removeItem: jest.Mock;
    };
    AsyncStorage.getItem.mockImplementation((key: string) => {
      if (key === 'orders.user.v1.uid') return Promise.resolve('user-1');
      return Promise.resolve(null);
    });
    await saveUserOrders([ORDER_DONE], null);

    expect(AsyncStorage.removeItem).not.toHaveBeenCalledWith(
      USER_ORDER_COUNTS_STORAGE_KEY,
    );
  });

  it('leaves the counts alone when none are given, so an optimistic patch cannot wipe them', async () => {
    await saveUserOrders([ORDER_DONE]);

    expect(mockRemoveItem).not.toHaveBeenCalledWith(
      USER_ORDER_COUNTS_STORAGE_KEY,
    );
  });

  it('clears the counts together with the list on sign-out', async () => {
    await clearUserOrders();

    expect(mockRemoveItem).toHaveBeenCalledWith(USER_ORDERS_STORAGE_KEY);
    expect(mockRemoveItem).toHaveBeenCalledWith(USER_ORDER_COUNTS_STORAGE_KEY);
    expect(mockRemoveItem).toHaveBeenCalledWith(USER_ORDERS_UID_STORAGE_KEY);
  });
});

describe('subscribeToUserOrders', () => {
  it('subscribes the snapshot to the signed-in uid', () => {
    const unsubscribe = subscribeToUserOrders(jest.fn());

    expect(mockSubscribeOrders).toHaveBeenCalledWith(
      'user-1',
      expect.any(Function),
      expect.any(Function),
    );

    unsubscribe();
  });

  it('does not subscribe when no user is signed in', () => {
    mockCurrentUser.uid = null;

    subscribeToUserOrders(jest.fn());

    expect(mockSubscribeOrders).not.toHaveBeenCalled();
  });

  it('caches live orders before notifying the handler', async () => {
    let pushOrders: ((orders: OrderSummary[]) => void) | undefined;
    mockSubscribeOrders.mockImplementation(
      (_uid: unknown, onOrders: unknown) => {
        pushOrders = onOrders as (orders: OrderSummary[]) => void;
        return jest.fn();
      },
    );

    const handler = jest.fn();
    const unsubscribe = subscribeToUserOrders(handler);

    (pushOrders as (orders: OrderSummary[]) => void)([ORDER_CONFIRMED]);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(storedOrders()).toStrictEqual([ORDER_CONFIRMED]);
    expect(handler).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it('does not subscribe when remote sync is off', () => {
    mockRemoteSyncEnabled.mockReturnValue(false);

    subscribeToUserOrders(jest.fn());

    expect(mockSubscribeOrders).not.toHaveBeenCalled();
  });

  it('notifies the handler when another tab writes the orders key', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToUserOrders(handler);

    window.dispatchEvent(
      new StorageEvent('storage', { key: USER_ORDERS_STORAGE_KEY }),
    );

    expect(handler).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('ignores unrelated keys and stops after unsubscribing', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToUserOrders(handler);

    window.dispatchEvent(new StorageEvent('storage', { key: 'other.key' }));
    expect(handler).not.toHaveBeenCalled();

    unsubscribe();
    window.dispatchEvent(
      new StorageEvent('storage', { key: USER_ORDERS_STORAGE_KEY }),
    );
    expect(handler).not.toHaveBeenCalled();
  });
});
