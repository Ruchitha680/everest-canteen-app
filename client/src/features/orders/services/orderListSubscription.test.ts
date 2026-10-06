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
  load: jest.Mock;
  save: jest.Mock;
  fetchAndCache: jest.Mock;
  warnSnapshotFailedOnce: jest.Mock;
  sseSupported: jest.Mock;
  subscribeSnapshot: jest.Mock;
  subscribeSse: jest.Mock;
}

function buildConfig(overrides: Overrides = {}): TestConfig {
  return {
    handler: jest.fn(),
    getAuthToken: async () => 'tok-1',
    storageKey: 'orders.test.v1',
    load: jest.fn(async (): Promise<OrderSummary[] | null> => null),
    save: jest.fn(async (_orders: OrderSummary[]): Promise<void> => {}),
    fetchAndCache: jest.fn(
      async (_token: string): Promise<OrderSummary[] | null> => [],
    ),
    warnSnapshotFailedOnce: jest.fn(),
    sseSupported: jest.fn(() => false),
    subscribeSnapshot: jest.fn(
      (
        _onOrders: (orders: OrderSummary[]) => void,
        _onError: () => void,
        _includeRefundStatuses: boolean,
      ) => jest.fn(),
    ),
    subscribeSse: jest.fn(
      (
        _onOrders: (orders: OrderSummary[]) => void,
        _onError: () => void,
        _getAuthToken: () => Promise<string | null>,
      ) => jest.fn(),
    ),
    ...overrides,
  } as TestConfig;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRemoteSyncEnabled.mockReturnValue(true);
});

describe('subscribeToOrderList', () => {
  describe('channel selection on web', () => {
    it('subscribes to the snapshot when no uid is required', () => {
      const config = buildConfig({});

      subscribeToOrderList(config);

      expect(config.subscribeSnapshot).toHaveBeenCalledTimes(1);
      expect(config.subscribeSse).not.toHaveBeenCalled();
    });

    it('subscribes to the snapshot scoped to the available uid', () => {
      const config = buildConfig({ requireUid: () => 'user-1' });

      subscribeToOrderList(config);

      expect(config.subscribeSnapshot).toHaveBeenCalledTimes(1);
      expect(config.subscribeSse).not.toHaveBeenCalled();
    });

    // The privacy-critical case: a user-order snapshot without a uid filter
    // would deliver every customer's orders. With no uid the snapshot must be
    // skipped entirely and the list must degrade to polling its own endpoint.
    it('never subscribes unfiltered when a required uid is unavailable', () => {
      const config = buildConfig({ requireUid: () => null });

      subscribeToOrderList(config);

      expect(config.subscribeSnapshot).not.toHaveBeenCalled();
      expect(config.subscribeSse).not.toHaveBeenCalled();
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
    it('starts no channel and no poller', () => {
      mockRemoteSyncEnabled.mockReturnValue(false);
      const config = buildConfig({});

      subscribeToOrderList(config);

      expect(config.subscribeSnapshot).not.toHaveBeenCalled();
      expect(config.subscribeSse).not.toHaveBeenCalled();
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

    // A Firestore error must not silently double up on request volume by
    // starting a poller alongside the broken snapshot.
    it('warns without polling when the snapshot reports an error', async () => {
      jest.useFakeTimers();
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
      await jest.advanceTimersByTimeAsync(10_000);

      expect(config.warnSnapshotFailedOnce).toHaveBeenCalledTimes(1);
      expect(config.fetchAndCache).not.toHaveBeenCalled();

      jest.useRealTimers();
    });

    it('warns without polling when the snapshot throws', () => {
      const config = buildConfig({});
      config.subscribeSnapshot.mockImplementation(() => {
        throw new Error('firestore unavailable');
      });

      subscribeToOrderList(config);

      expect(config.warnSnapshotFailedOnce).toHaveBeenCalledTimes(1);
      expect(config.fetchAndCache).not.toHaveBeenCalled();
    });
  });
});
