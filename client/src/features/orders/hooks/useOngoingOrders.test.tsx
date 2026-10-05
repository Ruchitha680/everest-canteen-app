import { act } from 'react';
import renderer from 'react-test-renderer';

import { useOngoingOrders } from './useOngoingOrders';
import type { OrderSummary, OrderStatus } from '../types';

let mockRefundFeature = true;

jest.mock('../../../services/featureFlags/FeatureFlagsContext', () => ({
  useFeatureFlags: () => ({
    flags: { refundFeature: mockRefundFeature },
    isLoading: false,
    refresh: jest.fn(),
  }),
}));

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

const CONFIRMED = order('Confirmed', 'ORD-1');
const ACCEPTED = order('Accepted', 'ORD-2');
const CANCELLED = order('Cancelled', 'ORD-3');
const DONE = order('Done', 'ORD-4');

async function renderHook(orders: OrderSummary[]) {
  let latest!: ReturnType<typeof useOngoingOrders>;
  function Probe() {
    latest = useOngoingOrders(orders);
    return null;
  }
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<Probe />);
  });
  return { tree, result: () => latest };
}

beforeEach(() => {
  mockRefundFeature = true;
});

describe('useOngoingOrders', () => {
  it('returns Confirmed orders when the refund feature is on', async () => {
    const { result } = await renderHook([CONFIRMED, DONE]);

    expect(result().ongoingOrders.map((o) => o.orderId)).toEqual(['ORD-1']);
  });

  it('returns Confirmed orders when the refund feature is off', async () => {
    mockRefundFeature = false;
    const { result } = await renderHook([CONFIRMED, DONE]);

    expect(result().ongoingOrders.map((o) => o.orderId)).toEqual(['ORD-1']);
  });

  it('additionally returns Accepted and Cancelled when the refund feature is on', async () => {
    const { result } = await renderHook([CONFIRMED, ACCEPTED, CANCELLED, DONE]);

    expect(result().ongoingOrders.map((o) => o.orderId)).toEqual([
      'ORD-1',
      'ORD-2',
      'ORD-3',
    ]);
  });

  it('excludes Accepted and Cancelled when the refund feature is off', async () => {
    mockRefundFeature = false;
    const { result } = await renderHook([ACCEPTED, CANCELLED, DONE]);

    expect(result().ongoingOrders).toEqual([]);
  });

  it('maps ongoingOrderIds from the ongoing order ids', async () => {
    const { result } = await renderHook([CONFIRMED, ACCEPTED, DONE]);

    expect(result().ongoingOrderIds).toEqual(['ORD-1', 'ORD-2']);
  });

  it('returns empty arrays for an empty list', async () => {
    const { result } = await renderHook([]);

    expect(result().ongoingOrders).toEqual([]);
    expect(result().ongoingOrderIds).toEqual([]);
  });
});
