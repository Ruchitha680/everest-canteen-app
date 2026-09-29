import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OrderSummary } from '../../orders/types';
import {
  KITCHEN_QUEUE_STORAGE_KEY,
  fetchAndCacheRemoteKitchenQueue,
  loadKitchenQueue,
  optimisticallySetOrderStatus,
  saveKitchenQueue,
  subscribeToKitchenQueue,
} from './kitchenQueueStorage';
import { REMOTE_POLL_INTERVAL_MS } from '../../menu/services/menuStorage';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

const mockSubscribeQueue = jest.fn((..._args: unknown[]) => jest.fn());

jest.mock('./kitchenRealtime', () => ({
  subscribeRemotePendingOrders: (...args: unknown[]) =>
    mockSubscribeQueue(...args),
  realtimeKitchenSSESupported: () => false,
  subscribeRemotePendingOrdersSSE: (...args: unknown[]) =>
    mockSubscribeQueue(...args),
}));

const mockGetItem = AsyncStorage.getItem as jest.Mock;
const mockSetItem = AsyncStorage.setItem as jest.Mock;

const ORDER_A: OrderSummary = {
  orderId: 'ORD-1111',
  uid: 'user-1',
  status: 'Confirmed',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [],
  amountPaise: 2000,
  currency: 'INR',
};

const ORDER_B: OrderSummary = {
  ...ORDER_A,
  orderId: 'ORD-2222',
  createdAt: '2026-08-24T04:00:00.000Z',
};

describe('loadKitchenQueue / saveKitchenQueue', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns null when nothing is stored', async () => {
    mockGetItem.mockResolvedValue(null);

    await expect(loadKitchenQueue()).resolves.toBeNull();
  });

  it('round-trips a stored pending queue', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify([ORDER_A]));

    await expect(loadKitchenQueue()).resolves.toStrictEqual([ORDER_A]);

    mockSetItem.mockResolvedValue(undefined);
    await saveKitchenQueue([ORDER_B]);
    expect(mockSetItem).toHaveBeenCalledWith(
      KITCHEN_QUEUE_STORAGE_KEY,
      JSON.stringify([ORDER_B]),
    );
  });

  it('returns null for corrupt or malformed values', async () => {
    mockGetItem.mockResolvedValue('{not-json');
    await expect(loadKitchenQueue()).resolves.toBeNull();

    mockGetItem.mockResolvedValue(JSON.stringify({ nope: true }));
    await expect(loadKitchenQueue()).resolves.toBeNull();
  });
});

describe('shared-store queue sync (remote sync on)', () => {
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

  it('caches the fetched pending queue', async () => {
    mockGetItem.mockResolvedValue(null);
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ orders: [ORDER_A, ORDER_B] }),
    });

    await expect(
      fetchAndCacheRemoteKitchenQueue('tok-1'),
    ).resolves.toStrictEqual([ORDER_A, ORDER_B]);
    expect(mockSetItem).toHaveBeenCalledWith(
      KITCHEN_QUEUE_STORAGE_KEY,
      JSON.stringify([ORDER_A, ORDER_B]),
    );
  });

  it('prefers the snapshot channel over polling on web', async () => {
    jest.useFakeTimers();
    let pushOrders: ((orders: OrderSummary[]) => void) | undefined;
    const stopRealtime = jest.fn();
    mockSubscribeQueue.mockImplementation((onOrders: unknown) => {
      pushOrders = onOrders as (orders: OrderSummary[]) => void;
      return stopRealtime;
    });
    mockGetItem.mockResolvedValue(null);

    global.fetch = jest.fn();
    const handler = jest.fn();
    const unsubscribe = subscribeToKitchenQueue(handler, getAuthToken);

    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS * 3);
    expect(global.fetch).not.toHaveBeenCalled();

    pushOrders?.([ORDER_A]);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(handler).toHaveBeenCalledTimes(1);
    expect(mockSetItem).toHaveBeenCalledWith(
      KITCHEN_QUEUE_STORAGE_KEY,
      JSON.stringify([ORDER_A]),
    );

    unsubscribe();
    expect(stopRealtime).toHaveBeenCalledTimes(1);
  });

  it('does NOT start HTTP polling when the snapshot channel errors', async () => {
    jest.useFakeTimers();
    let signalError: (() => void) | undefined;
    mockSubscribeQueue.mockImplementation(
      (_onOrders: unknown, error: unknown) => {
        signalError = error as (() => void) | undefined;
        return jest.fn();
      },
    );
    mockGetItem.mockResolvedValue(JSON.stringify([ORDER_A]));
    global.fetch = jest.fn();

    const handler = jest.fn();
    const unsubscribe = subscribeToKitchenQueue(handler, getAuthToken);

    signalError?.();
    // Advance well past the poll interval: a failed web snapshot must not
    // start a 2s HTTP poll.
    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS * 10);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();

    unsubscribe();
  });
});

describe('subscribeToKitchenQueue storage events', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('notifies the handler when another tab writes the queue key', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToKitchenQueue(handler, async () => null);

    window.dispatchEvent(
      new StorageEvent('storage', { key: KITCHEN_QUEUE_STORAGE_KEY }),
    );

    expect(handler).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('ignores unrelated keys and stops after unsubscribing', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToKitchenQueue(handler, async () => null);

    window.dispatchEvent(new StorageEvent('storage', { key: 'other.key' }));
    expect(handler).not.toHaveBeenCalled();

    unsubscribe();
    window.dispatchEvent(
      new StorageEvent('storage', { key: KITCHEN_QUEUE_STORAGE_KEY }),
    );
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('optimisticallySetOrderStatus', () => {
  const cachedOrder = (orderId: string) => ({
    orderId,
    uid: 'user-1',
    status: 'Confirmed',
    createdAt: '2026-08-24T03:00:00.000Z',
    items: [],
    amountPaise: 2000,
    currency: 'INR',
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetItem.mockReset();
    mockSetItem.mockReset();
    mockGetItem.mockResolvedValue(
      JSON.stringify([cachedOrder('ORD-1'), cachedOrder('ORD-2')]),
    );
    mockSetItem.mockResolvedValue(undefined);
  });

  it('rewrites the status while keeping the order in the queue', async () => {
    await optimisticallySetOrderStatus('ORD-1', 'Accepted');

    const [, payload] = mockSetItem.mock.calls[0];
    expect(JSON.parse(payload)).toEqual([
      { ...cachedOrder('ORD-1'), status: 'Accepted' },
      cachedOrder('ORD-2'),
    ]);
  });

  it('keeps a cancelled order visible instead of filtering it out', async () => {
    await optimisticallySetOrderStatus('ORD-2', 'Cancelled');

    const [, payload] = mockSetItem.mock.calls[0];
    const written = JSON.parse(payload);
    expect(written).toHaveLength(2);
    expect(written[1].status).toBe('Cancelled');
  });

  it('does not resurrect an order that is not cached', async () => {
    await optimisticallySetOrderStatus('ORD-missing', 'Accepted');

    expect(mockSetItem).not.toHaveBeenCalled();
  });

  it('never throws when there is no cache yet', async () => {
    mockGetItem.mockResolvedValue(null);

    await expect(
      optimisticallySetOrderStatus('ORD-1', 'Accepted'),
    ).resolves.toBeUndefined();
    expect(mockSetItem).not.toHaveBeenCalled();
  });
});
