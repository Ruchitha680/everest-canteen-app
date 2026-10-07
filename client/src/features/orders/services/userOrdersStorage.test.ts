import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OrderSummary } from '../types';
import {
  USER_ORDERS_STORAGE_KEY,
  USER_ORDER_COUNTS_STORAGE_KEY,
  clearUserOrders,
  fetchAndCacheRemoteUserOrders,
  loadUserOrderCounts,
  loadUserOrders,
  optimisticallySetUserOrderStatus,
  saveUserOrders,
  subscribeToUserOrders,
} from './userOrdersStorage';
import { REMOTE_POLL_INTERVAL_MS } from '../../menu/services/menuStorage';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

const mockSubscribeOrders = jest.fn((..._args: unknown[]) => jest.fn());

jest.mock('./orderRealtime', () => ({
  subscribeRemoteUserOrders: (...args: unknown[]) =>
    mockSubscribeOrders(...args),
  realtimeUserOrdersSSESupported: () => false,
  subscribeRemoteUserOrdersSSE: (...args: unknown[]) =>
    mockSubscribeOrders(...args),
}));

const mockListOrders = jest.fn();

jest.mock('./ordersApi', () => ({
  listOrders: (...args: unknown[]) => mockListOrders(...args),
}));

const mockCurrentUser: { uid: string | null } = { uid: 'user-1' };

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({ currentUser: mockCurrentUser }),
}));

const mockGetItem = AsyncStorage.getItem as jest.Mock;
const mockSetItem = AsyncStorage.setItem as jest.Mock;
const mockRemoveItem = AsyncStorage.removeItem as jest.Mock;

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

describe('optimisticallySetUserOrderStatus', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rewrites only the matching order and leaves the rest untouched', async () => {
    const other = { ...ORDER_CONFIRMED, orderId: 'ORD-9999' };
    mockGetItem.mockResolvedValue(JSON.stringify([ORDER_CONFIRMED, other]));
    mockSetItem.mockResolvedValue(undefined);

    await optimisticallySetUserOrderStatus('ORD-1111', 'Cancelled');

    expect(mockSetItem).toHaveBeenCalledWith(
      USER_ORDERS_STORAGE_KEY,
      JSON.stringify([{ ...ORDER_CONFIRMED, status: 'Cancelled' }, other]),
    );
  });

  it('no-ops when the order is not cached, leaving the server authoritative', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify([ORDER_CONFIRMED]));

    await optimisticallySetUserOrderStatus('ORD-404', 'Cancelled');

    expect(mockSetItem).not.toHaveBeenCalled();
  });

  it('no-ops when nothing is cached', async () => {
    mockGetItem.mockResolvedValue(null);

    await optimisticallySetUserOrderStatus('ORD-1111', 'Cancelled');

    expect(mockSetItem).not.toHaveBeenCalled();
  });
});

describe('loadUserOrders / saveUserOrders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns null when nothing is stored', async () => {
    mockGetItem.mockResolvedValue(null);

    await expect(loadUserOrders()).resolves.toBeNull();
  });

  it('round-trips a stored order list', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify([ORDER_CONFIRMED]));

    await expect(loadUserOrders()).resolves.toStrictEqual([ORDER_CONFIRMED]);

    mockSetItem.mockResolvedValue(undefined);
    await saveUserOrders([ORDER_DONE]);
    expect(mockSetItem).toHaveBeenCalledWith(
      USER_ORDERS_STORAGE_KEY,
      JSON.stringify([ORDER_DONE]),
    );
  });

  it('returns null for corrupt or malformed values', async () => {
    mockGetItem.mockResolvedValue('{not-json');
    await expect(loadUserOrders()).resolves.toBeNull();

    mockGetItem.mockResolvedValue(JSON.stringify('orders'));
    await expect(loadUserOrders()).resolves.toBeNull();
  });
});

describe('order counts storage', () => {
  const COUNTS = { ongoing: 3, delivered: 4 };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('round-trips the counts stored beside the list', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify(COUNTS));

    await expect(loadUserOrderCounts()).resolves.toStrictEqual(COUNTS);
  });

  it('returns null for missing or malformed counts', async () => {
    mockGetItem.mockResolvedValue(null);
    await expect(loadUserOrderCounts()).resolves.toBeNull();

    mockGetItem.mockResolvedValue(JSON.stringify({ ongoing: '3' }));
    await expect(loadUserOrderCounts()).resolves.toBeNull();

    mockGetItem.mockResolvedValue('{not-json');
    await expect(loadUserOrderCounts()).resolves.toBeNull();
  });

  it('stores counts alongside the order list', async () => {
    await saveUserOrders([ORDER_DONE], COUNTS);

    expect(mockSetItem).toHaveBeenCalledWith(
      USER_ORDERS_STORAGE_KEY,
      JSON.stringify([ORDER_DONE]),
    );
    expect(mockSetItem).toHaveBeenCalledWith(
      USER_ORDER_COUNTS_STORAGE_KEY,
      JSON.stringify(COUNTS),
    );
  });

  it('drops the counts when a complete list is cached', async () => {
    await saveUserOrders([ORDER_DONE], null);

    expect(mockRemoveItem).toHaveBeenCalledWith(USER_ORDER_COUNTS_STORAGE_KEY);
  });

  it('leaves the counts alone when none are given, so an optimistic patch cannot wipe them', async () => {
    await saveUserOrders([ORDER_DONE]);

    expect(mockSetItem).toHaveBeenCalledTimes(1);
    expect(mockRemoveItem).not.toHaveBeenCalled();
  });

  it('clears the counts together with the list on sign-out', async () => {
    await clearUserOrders();

    expect(mockRemoveItem).toHaveBeenCalledWith(USER_ORDERS_STORAGE_KEY);
    expect(mockRemoveItem).toHaveBeenCalledWith(USER_ORDER_COUNTS_STORAGE_KEY);
  });
});

describe('shared-store orders sync (remote sync on)', () => {
  const ORIGINAL_ENV = { ...process.env };
  const getAuthToken = async () => 'tok-1';

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://api.test';
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('caches the fetched order list', async () => {
    mockGetItem.mockResolvedValue(null);
    mockListOrders.mockResolvedValue({ orders: [ORDER_CONFIRMED] });

    await expect(fetchAndCacheRemoteUserOrders('tok-1')).resolves.toStrictEqual(
      [ORDER_CONFIRMED],
    );
    expect(mockListOrders).toHaveBeenCalledWith('tok-1', undefined);
    expect(mockSetItem).toHaveBeenCalledWith(
      USER_ORDERS_STORAGE_KEY,
      JSON.stringify([ORDER_CONFIRMED]),
    );
  });

  it('caches the counts that arrive with a scoped view', async () => {
    mockGetItem.mockResolvedValue(null);
    mockListOrders.mockResolvedValue({
      orders: [ORDER_DONE],
      counts: { ongoing: 0, delivered: 1 },
    });

    await expect(
      fetchAndCacheRemoteUserOrders('tok-1', 'delivered'),
    ).resolves.toStrictEqual([ORDER_DONE]);

    expect(mockListOrders).toHaveBeenCalledWith('tok-1', 'delivered');
    expect(mockSetItem).toHaveBeenCalledWith(
      USER_ORDER_COUNTS_STORAGE_KEY,
      JSON.stringify({ ongoing: 0, delivered: 1 }),
    );
  });

  it('drops stale counts when the response is a complete list', async () => {
    mockGetItem.mockResolvedValue(null);
    mockListOrders.mockResolvedValue({ orders: [ORDER_CONFIRMED] });

    await fetchAndCacheRemoteUserOrders('tok-1');

    expect(mockRemoveItem).toHaveBeenCalledWith(USER_ORDER_COUNTS_STORAGE_KEY);
  });

  it('forwards the active view to the remote fetch', async () => {
    jest.useFakeTimers();
    mockCurrentUser.uid = null;
    mockGetItem.mockResolvedValue(null);
    mockListOrders.mockResolvedValue({ orders: [] });

    const unsubscribe = subscribeToUserOrders(
      jest.fn(),
      getAuthToken,
      'delivered',
    );
    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS * 2);

    expect(mockListOrders).toHaveBeenCalledWith('tok-1', 'delivered');

    unsubscribe();
    mockCurrentUser.uid = 'user-1';
  });

  it('prefers the snapshot channel over polling on web', async () => {
    jest.useFakeTimers();
    let pushedUid: string | undefined;
    let pushOrders: ((orders: OrderSummary[]) => void) | undefined;
    const stopRealtime = jest.fn();
    mockSubscribeOrders.mockImplementation(
      (uid: unknown, onOrders: unknown) => {
        pushedUid = uid as string;
        pushOrders = onOrders as (orders: OrderSummary[]) => void;
        return stopRealtime;
      },
    );
    mockGetItem.mockResolvedValue(null);
    mockListOrders.mockResolvedValue({ orders: [] });

    const handler = jest.fn();
    const unsubscribe = subscribeToUserOrders(handler, getAuthToken);

    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS * 3);
    expect(mockListOrders).not.toHaveBeenCalled();

    pushOrders?.([ORDER_CONFIRMED]);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(handler).toHaveBeenCalledTimes(1);
    expect(pushedUid).toBe('user-1');
    expect(mockSetItem).toHaveBeenCalledWith(
      USER_ORDERS_STORAGE_KEY,
      JSON.stringify([ORDER_CONFIRMED]),
    );

    unsubscribe();
    expect(stopRealtime).toHaveBeenCalledTimes(1);
  });

  it('does NOT start HTTP polling when the snapshot channel errors', async () => {
    jest.useFakeTimers();
    let signalError: (() => void) | undefined;
    mockSubscribeOrders.mockImplementation(
      (_uid: unknown, _onOrders: unknown, error: unknown) => {
        signalError = error as (() => void) | undefined;
        return jest.fn();
      },
    );
    mockGetItem.mockResolvedValue(JSON.stringify([ORDER_DONE]));
    mockListOrders.mockResolvedValue({
      orders: [ORDER_DONE, ORDER_CONFIRMED],
    });

    const handler = jest.fn();
    const unsubscribe = subscribeToUserOrders(handler, getAuthToken);

    signalError?.();
    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS * 10);
    expect(mockListOrders).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();

    unsubscribe();
  });
});

describe('subscribeToUserOrders storage events', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('notifies the handler when another tab writes the orders key', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToUserOrders(handler, async () => null);

    window.dispatchEvent(
      new StorageEvent('storage', { key: USER_ORDERS_STORAGE_KEY }),
    );

    expect(handler).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('ignores unrelated keys and stops after unsubscribing', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToUserOrders(handler, async () => null);

    window.dispatchEvent(new StorageEvent('storage', { key: 'other.key' }));
    expect(handler).not.toHaveBeenCalled();

    unsubscribe();
    window.dispatchEvent(
      new StorageEvent('storage', { key: USER_ORDERS_STORAGE_KEY }),
    );
    expect(handler).not.toHaveBeenCalled();
  });
});
