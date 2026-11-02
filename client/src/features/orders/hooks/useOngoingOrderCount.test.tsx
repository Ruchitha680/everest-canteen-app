import { act } from 'react';
import renderer from 'react-test-renderer';

import type { OrderSummary, OrderStatus } from '../types';

let mockStoredOrders: OrderSummary[] | null = null;
let mockPushOrders: (() => void) | undefined;
let mockRefundFeature = true;

jest.mock('../../../services/featureFlags/FeatureFlagsContext', () => ({
  useFeatureFlags: () => ({
    flags: { refundFeature: mockRefundFeature },
    isLoading: false,
    refresh: jest.fn(),
  }),
}));

jest.mock('../../auth/context/SessionContext', () => ({
  useSession: () => ({
    user: { uid: 'user-1' },
    getIdToken: async () => 'tok-1',
  }),
}));

jest.mock('../../menu/services/menuApi', () => ({
  remoteSyncEnabled: () => true,
}));

jest.mock('../services/userOrdersStorage', () => ({
  loadUserOrders: () => Promise.resolve(mockStoredOrders),
  subscribeToUserOrders: (handler: () => void) => {
    mockPushOrders = handler;
    return () => {};
  },
}));

import { useOngoingOrderCount } from './useOngoingOrderCount';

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

async function renderHook() {
  let latest = -1;
  function Probe() {
    latest = useOngoingOrderCount();
    return null;
  }
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<Probe />);
  });
  return { tree, result: () => latest };
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

beforeEach(() => {
  mockStoredOrders = null;
  mockPushOrders = undefined;
  mockRefundFeature = true;
});

describe('useOngoingOrderCount', () => {
  it('counts the cached ongoing orders', async () => {
    mockStoredOrders = [
      order('Confirmed', 'ORD-1'),
      order('Accepted', 'ORD-2'),
      order('Done', 'ORD-3'),
      order('Cancelled', 'ORD-4'),
    ];

    const { result } = await renderHook();

    expect(result()).toBe(2);
  });

  it('updates when the realtime subscription pushes new orders', async () => {
    const { result } = await renderHook();
    expect(result()).toBe(0);

    mockStoredOrders = [order('Confirmed', 'ORD-1')];

    await act(async () => {
      mockPushOrders?.();
    });
    await flush();

    expect(result()).toBe(1);
  });

  it('drops Accepted orders when the refund feature is off', async () => {
    mockRefundFeature = false;
    mockStoredOrders = [
      order('Confirmed', 'ORD-1'),
      order('Accepted', 'ORD-2'),
    ];

    const { result } = await renderHook();

    expect(result()).toBe(1);
  });
});
