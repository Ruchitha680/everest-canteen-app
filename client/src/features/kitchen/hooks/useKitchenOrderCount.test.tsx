import { act } from 'react';
import renderer from 'react-test-renderer';

import type { OrderSummary, OrderStatus } from '../../orders/types';

let mockQueue: OrderSummary[] | null = null;
let mockPushQueue: (() => void) | undefined;
let mockRefundFeature = true;
let mockSubscribeCalls = 0;
let mockIncludeRefundStatuses: boolean | undefined;

jest.mock('../../../services/featureFlags/FeatureFlagsContext', () => ({
  useFeatureFlags: () => ({
    flags: { refundFeature: mockRefundFeature },
    isLoading: false,
    refresh: jest.fn(),
  }),
}));

jest.mock('../services/kitchenQueueStorage', () => ({
  loadKitchenQueue: () => Promise.resolve(mockQueue),
  subscribeToKitchenQueue: (
    handler: () => void,
    includeRefundStatuses: boolean,
  ) => {
    mockPushQueue = handler;
    mockSubscribeCalls += 1;
    mockIncludeRefundStatuses = includeRefundStatuses;
    return () => {};
  },
}));

import { useKitchenOrderCount } from './useKitchenOrderCount';

function order(status: OrderStatus, orderId: string): OrderSummary {
  return {
    orderId,
    uid: 'user-1',
    status,
    createdAt: '2026-08-24T03:00:00.000Z',
    items: [],
    amountPaise: 2000,
    currency: 'INR',
  };
}

let latest = -1;

function Probe({ enabled }: { enabled: boolean }) {
  latest = useKitchenOrderCount(enabled);
  return null;
}

async function renderHook(enabled = true) {
  latest = -1;

  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<Probe enabled={enabled} />);
  });
  return { tree, result: () => latest };
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

beforeEach(() => {
  mockQueue = null;
  mockPushQueue = undefined;
  mockRefundFeature = true;
  mockSubscribeCalls = 0;
  mockIncludeRefundStatuses = undefined;
});

describe('useKitchenOrderCount', () => {
  it('counts the ongoing kitchen orders', async () => {
    mockQueue = [
      order('Confirmed', 'ORD-1'),
      order('Accepted', 'ORD-2'),
      order('Done', 'ORD-3'),
      order('Cancelled', 'ORD-4'),
    ];

    const { result } = await renderHook();

    expect(result()).toBe(2);
  });

  it('updates when the kitchen queue pushes new orders', async () => {
    const { result } = await renderHook();
    expect(result()).toBe(0);

    mockQueue = [order('Confirmed', 'ORD-1'), order('Accepted', 'ORD-2')];

    await act(async () => {
      mockPushQueue?.();
    });
    await flush();

    expect(result()).toBe(2);
  });

  it('does not subscribe or count when disabled', async () => {
    mockQueue = [order('Confirmed', 'ORD-1')];

    const { result } = await renderHook(false);
    await flush();

    expect(result()).toBe(0);
    expect(mockSubscribeCalls).toBe(0);
  });

  it('starts counting when enabled', async () => {
    mockQueue = [order('Confirmed', 'ORD-1')];

    const { tree, result } = await renderHook(false);
    await flush();
    expect(result()).toBe(0);

    await act(async () => {
      tree.update(<Probe enabled />);
    });
    await flush();

    expect(result()).toBe(1);
    expect(mockSubscribeCalls).toBe(1);
  });

  it('subscribes with the refund feature setting', async () => {
    mockRefundFeature = false;

    await renderHook();
    await flush();

    expect(mockIncludeRefundStatuses).toBe(false);
  });
});
