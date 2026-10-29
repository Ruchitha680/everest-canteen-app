import { subscribeToOrderList } from './orderListSubscription';
import type { SubscribeToOrderListConfig } from './orderListSubscription';
import type { OrderSummary } from '../types';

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

const ORDER: OrderSummary = {
  orderId: 'ORD-1',
  uid: 'user-1',
  status: 'Confirmed',
  items: [],
  createdAt: '2026-08-24T03:00:00.000Z',
  amountPaise: 2000,
  currency: 'INR',
};

type Overrides = Partial<SubscribeToOrderListConfig>;

interface TestConfig extends SubscribeToOrderListConfig {
  handler: jest.Mock;
  save: jest.Mock;
  warnSnapshotFailedOnce: jest.Mock;
  subscribeSnapshot: jest.Mock;
}

function buildConfig(overrides: Overrides = {}): TestConfig {
  return {
    handler: jest.fn(),
    storageKey: 'orders.test.v1',
    save: jest.fn(async (_orders: OrderSummary[]): Promise<void> => {}),
    warnSnapshotFailedOnce: jest.fn(),
    subscribeSnapshot: jest.fn(
      (
        _onOrders: (orders: OrderSummary[]) => void,
        _onError: () => void,
        _includeRefundStatuses: boolean,
      ) => jest.fn(),
    ),
    ...overrides,
  } as TestConfig;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRemoteSyncEnabled.mockReturnValue(true);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('subscribeToOrderList', () => {
  describe('snapshot subscription', () => {
    it('subscribes to the snapshot when no uid is required', () => {
      const config = buildConfig({});

      subscribeToOrderList(config);

      expect(config.subscribeSnapshot).toHaveBeenCalledTimes(1);
    });

    it('subscribes to the snapshot scoped to the available uid', () => {
      const config = buildConfig({ requireUid: () => 'user-1' });

      subscribeToOrderList(config);

      expect(config.subscribeSnapshot).toHaveBeenCalledTimes(1);
    });

    it('never subscribes unfiltered when a required uid is unavailable', () => {
      const config = buildConfig({ requireUid: () => null });

      subscribeToOrderList(config);

      expect(config.subscribeSnapshot).not.toHaveBeenCalled();
    });

    it('forwards includeRefundStatuses to the snapshot', () => {
      const config = buildConfig({ includeRefundStatuses: true });

      subscribeToOrderList(config);

      expect(config.subscribeSnapshot).toHaveBeenCalledWith(
        expect.any(Function),
        expect.any(Function),
        true,
      );
    });

    it('defaults includeRefundStatuses to false', () => {
      const config = buildConfig({});

      subscribeToOrderList(config);

      expect(config.subscribeSnapshot).toHaveBeenCalledWith(
        expect.any(Function),
        expect.any(Function),
        false,
      );
    });
  });

  describe('when remote sync is off', () => {
    it('starts no snapshot', () => {
      mockRemoteSyncEnabled.mockReturnValue(false);
      const config = buildConfig({});

      subscribeToOrderList(config);

      expect(config.subscribeSnapshot).not.toHaveBeenCalled();
    });
  });

  describe('teardown', () => {
    it('calls every unsubscribe exactly once', () => {
      const stopSnapshot = jest.fn();
      const config = buildConfig({});
      config.subscribeSnapshot.mockReturnValue(stopSnapshot);

      const unsubscribe = subscribeToOrderList(config);
      unsubscribe();

      expect(stopSnapshot).toHaveBeenCalledTimes(1);
    });
  });

  describe('snapshot delivery', () => {
    it('caches the orders before notifying the handler', async () => {
      let pushOrders: ((orders: OrderSummary[]) => void) | undefined;
      const config = buildConfig({});
      config.subscribeSnapshot.mockImplementation(
        (onOrders: (orders: OrderSummary[]) => void) => {
          pushOrders = onOrders;
          return jest.fn();
        },
      );

      subscribeToOrderList(config);
      (pushOrders as (orders: OrderSummary[]) => void)([ORDER]);
      await Promise.resolve();
      await Promise.resolve();

      expect(config.save).toHaveBeenCalledWith([ORDER]);
      expect(config.handler).toHaveBeenCalledTimes(1);
    });

    it('warns when the snapshot reports an error', () => {
      let pushError: (() => void) | undefined;
      const config = buildConfig({});
      config.subscribeSnapshot.mockImplementation(
        (_onOrders: (orders: OrderSummary[]) => void, onError: () => void) => {
          pushError = onError;
          return jest.fn();
        },
      );

      subscribeToOrderList(config);
      (pushError as () => void)();

      expect(config.warnSnapshotFailedOnce).toHaveBeenCalledTimes(1);
    });

    it('warns when the snapshot throws', () => {
      const config = buildConfig({});
      config.subscribeSnapshot.mockImplementation(() => {
        throw new Error('firestore unavailable');
      });

      subscribeToOrderList(config);

      expect(config.warnSnapshotFailedOnce).toHaveBeenCalledTimes(1);
    });

    it('uses the slower HTTP fallback after a listener error', async () => {
      let pushError: (() => void) | undefined;
      const fallbackRefresh = jest.fn().mockResolvedValue([ORDER]);
      const config = buildConfig({ fallbackRefresh });
      config.subscribeSnapshot.mockImplementation(
        (_onOrders: (orders: OrderSummary[]) => void, onError: () => void) => {
          pushError = onError;
          return jest.fn();
        },
      );

      const unsubscribe = subscribeToOrderList(config);
      (pushError as () => void)();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();

      expect(fallbackRefresh).toHaveBeenCalledTimes(1);
      expect(config.save).toHaveBeenCalledWith([ORDER]);
      expect(config.handler).toHaveBeenCalledTimes(1);
      unsubscribe();
    });

    it('hydrates from HTTP only when the initial snapshot is delayed', async () => {
      jest.useFakeTimers();
      const fallbackRefresh = jest.fn().mockResolvedValue([ORDER]);
      const config = buildConfig({ fallbackRefresh });
      const unsubscribe = subscribeToOrderList(config);

      jest.advanceTimersByTime(7_999);
      expect(fallbackRefresh).not.toHaveBeenCalled();

      jest.advanceTimersByTime(1);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();

      expect(fallbackRefresh).toHaveBeenCalledTimes(1);
      expect(config.save).toHaveBeenCalledWith([ORDER]);
      unsubscribe();
    });
  });

  describe('storage events', () => {
    it('notifies the handler when another tab writes the orders key', () => {
      const config = buildConfig({});

      const unsubscribe = subscribeToOrderList(config);
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'orders.test.v1' }),
      );

      expect(config.handler).toHaveBeenCalledTimes(1);
      unsubscribe();
    });

    it('keeps listening to storage events when remote sync is off', () => {
      mockRemoteSyncEnabled.mockReturnValue(false);
      const config = buildConfig({});

      const unsubscribe = subscribeToOrderList(config);
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'orders.test.v1' }),
      );

      expect(config.handler).toHaveBeenCalledTimes(1);
      unsubscribe();
    });

    it('ignores unrelated keys and stops after unsubscribing', () => {
      const config = buildConfig({});

      const unsubscribe = subscribeToOrderList(config);
      window.dispatchEvent(new StorageEvent('storage', { key: 'other.key' }));
      expect(config.handler).not.toHaveBeenCalled();

      unsubscribe();
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'orders.test.v1' }),
      );
      expect(config.handler).not.toHaveBeenCalled();
    });
  });
});
