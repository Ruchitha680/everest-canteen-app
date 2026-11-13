import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OrderSummary } from '../../orders/types';
import {
  KITCHEN_QUEUE_STORAGE_KEY,
  loadKitchenQueue,
  optimisticallySetOrderStatus,
  saveKitchenQueue,
  subscribeToKitchenQueue,
} from './kitchenQueueStorage';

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

describe('subscribeToKitchenQueue', () => {
  const ORIGINAL_SYNC = process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
  });

  afterEach(() => {
    if (ORIGINAL_SYNC === undefined) {
      delete process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
    } else {
      process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = ORIGINAL_SYNC;
    }
  });

  it('caches live orders before notifying the handler', async () => {
    let pushOrders: ((orders: OrderSummary[]) => void) | undefined;
    const stopRealtime = jest.fn();
    mockSubscribeQueue.mockImplementation((onOrders: unknown) => {
      pushOrders = onOrders as (orders: OrderSummary[]) => void;
      return stopRealtime;
    });
    mockSetItem.mockResolvedValue(undefined);

    const handler = jest.fn();
    const unsubscribe = subscribeToKitchenQueue(handler);

    pushOrders?.([ORDER_A]);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(handler).toHaveBeenCalledTimes(1);
    expect(mockSetItem).toHaveBeenCalledWith(
      KITCHEN_QUEUE_STORAGE_KEY,
      JSON.stringify([ORDER_A]),
    );

    unsubscribe();
    expect(stopRealtime).toHaveBeenCalledTimes(1);
  });

  it('forwards the refund status flag to the snapshot', () => {
    subscribeToKitchenQueue(jest.fn(), true);

    expect(mockSubscribeQueue).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      true,
    );
  });

  it('does not subscribe when remote sync is off', () => {
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'off';

    subscribeToKitchenQueue(jest.fn());

    expect(mockSubscribeQueue).not.toHaveBeenCalled();

    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
  });

  it('notifies the handler when another tab writes the queue key', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToKitchenQueue(handler);

    window.dispatchEvent(
      new StorageEvent('storage', { key: KITCHEN_QUEUE_STORAGE_KEY }),
    );

    expect(handler).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('ignores unrelated keys and stops after unsubscribing', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToKitchenQueue(handler);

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
