import { act } from 'react';
import renderer from 'react-test-renderer';

import { ApiError } from '../../../services/api/apiClient';
import { useCustomerCancel } from './useCustomerCancel';
import type { OrderSummary } from '../types';

const mockCancelOwnOrder = jest.fn();
const mockOptimistic = jest.fn();

jest.mock('../services/ordersApi', () => ({
  cancelOwnOrder: (...args: unknown[]) => mockCancelOwnOrder(...args),
}));

jest.mock('../services/userOrdersStorage', () => ({
  optimisticallySetUserOrderStatus: (...args: unknown[]) =>
    mockOptimistic(...args),
}));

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
    uid: 'user-1',
    getIdToken: async () => 'tok-1',
  }),
}));

const PLACED: OrderSummary = {
  orderId: 'ORD-2633',
  uid: 'user-1',
  status: 'Confirmed',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [],
  amountPaise: 2000,
  currency: 'INR',
};

type CancelState = ReturnType<typeof useCustomerCancel>;

async function renderHook(refreshOrders: () => void = jest.fn()) {
  let latest!: CancelState;
  function Probe() {
    latest = useCustomerCancel({ refreshOrders });
    return null;
  }
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<Probe />);
  });
  return { tree, result: () => latest, refreshOrders };
}

describe('useCustomerCancel', () => {
  beforeEach(() => {
    mockRefundFeature = true;
    mockCancelOwnOrder.mockReset();
    mockOptimistic.mockReset();
    mockOptimistic.mockResolvedValue(undefined);
  });

  it('opens the confirmation for a placed order', async () => {
    const { result } = await renderHook();

    act(() => result().requestCancel(PLACED));

    expect(result().pendingCancelOrder).toStrictEqual(PLACED);
  });

  it('ignores a cancel request once the order is already preparing', async () => {
    const { result } = await renderHook();

    act(() => result().requestCancel({ ...PLACED, status: 'Accepted' }));

    expect(result().pendingCancelOrder).toBeNull();
  });

  it('ignores a cancel request for a terminal order', async () => {
    const { result } = await renderHook();

    act(() => result().requestCancel({ ...PLACED, status: 'Done' }));

    expect(result().pendingCancelOrder).toBeNull();
  });

  it('reports cancel as disabled while the feature flag is off', async () => {
    mockRefundFeature = false;
    const { result } = await renderHook();

    expect(result().cancelEnabled).toBe(false);
  });

  it('cancels, updates the cache and refreshes on confirmation', async () => {
    const { result, refreshOrders } = await renderHook();
    mockCancelOwnOrder.mockResolvedValue({
      order: {
        ...PLACED,
        status: 'Cancelled',
        refundStatus: 'processed',
        refundAmountPaise: 2000,
      },
    });

    act(() => result().requestCancel(PLACED));
    await act(async () => {
      await result().confirmCancel();
    });

    expect(mockCancelOwnOrder).toHaveBeenCalledWith('tok-1', 'ORD-2633');
    expect(mockOptimistic).toHaveBeenCalledWith('ORD-2633', 'Cancelled');
    expect(refreshOrders).toHaveBeenCalled();
    expect(result().notice).toBe(
      'Your order was cancelled. \u20b920.00 will be refunded to your original ' +
        'payment method, usually within 5-7 working days.',
    );
    expect(result().pendingCancelOrder).toBeNull();
    expect(result().cancellingOrderId).toBeNull();
  });

  it('surfaces a dedicated notice when the server forbids the cancel', async () => {
    const { result } = await renderHook();
    mockCancelOwnOrder.mockRejectedValue(
      new ApiError(403, 'FORBIDDEN', 'chef only'),
    );

    act(() => result().requestCancel(PLACED));
    await act(async () => {
      await result().confirmCancel();
    });

    expect(result().notice).toBe(
      "You can't cancel this order right now. Please contact the canteen.",
    );
    expect(mockOptimistic).not.toHaveBeenCalled();
  });

  it('converges the local view when the order is already gone', async () => {
    const { result } = await renderHook();
    mockCancelOwnOrder.mockRejectedValue(
      new ApiError(404, 'NOT_FOUND', 'gone'),
    );

    act(() => result().requestCancel(PLACED));
    await act(async () => {
      await result().confirmCancel();
    });

    expect(mockOptimistic).toHaveBeenCalledWith('ORD-2633', 'Cancelled');
    expect(result().notice).toBeNull();
  });

  it('falls back to a generic notice on a network failure', async () => {
    const { result } = await renderHook();
    mockCancelOwnOrder.mockRejectedValue(new Error('offline'));

    act(() => result().requestCancel(PLACED));
    await act(async () => {
      await result().confirmCancel();
    });

    expect(result().notice).toBe(
      "Couldn't cancel this order. Please try again.",
    );
  });

  it('tells the customer the refund is still being processed', async () => {
    const { result } = await renderHook();
    mockCancelOwnOrder.mockResolvedValue({
      order: {
        ...PLACED,
        status: 'Cancelled',
        refundStatus: 'pending',
        refundAmountPaise: 2000,
      },
    });

    act(() => result().requestCancel(PLACED));
    await act(async () => {
      await result().confirmCancel();
    });

    expect(result().notice).toBe(
      'Your order was cancelled. The refund of \u20b920.00 is being processed ' +
        'and may take a few minutes to appear.',
    );
  });

  it('falls back to the order total when the response omits the refund amount', async () => {
    const { result } = await renderHook();
    mockCancelOwnOrder.mockResolvedValue({
      order: { ...PLACED, status: 'Cancelled' },
    });

    act(() => result().requestCancel(PLACED));
    await act(async () => {
      await result().confirmCancel();
    });

    expect(result().notice).toContain('\u20b920.00');
  });

  it('explains an unrefundable order when the server rejects with 422', async () => {
    const { result } = await renderHook();
    mockCancelOwnOrder.mockRejectedValue(
      new ApiError(422, 'UNPROCESSABLE', 'no payment record'),
    );

    act(() => result().requestCancel(PLACED));
    await act(async () => {
      await result().confirmCancel();
    });

    expect(result().notice).toBe(
      "This order can't be refunded, so it was left as it is. Please contact the canteen.",
    );
    expect(mockOptimistic).not.toHaveBeenCalled();
  });

  it('tracks the in-flight order id while the request is pending', async () => {
    const { result } = await renderHook();
    let release!: () => void;
    mockCancelOwnOrder.mockReturnValue(
      new Promise((resolve) => {
        release = () => resolve({ order: { ...PLACED, status: 'Cancelled' } });
      }),
    );

    act(() => result().requestCancel(PLACED));
    let pending!: Promise<void>;
    act(() => {
      pending = result().confirmCancel();
    });

    await act(async () => {
      for (let tick = 0; tick < 5; tick += 1) {
        await Promise.resolve();
      }
    });
    expect(result().cancellingOrderId).toBe('ORD-2633');

    await act(async () => {
      release();
      await pending;
    });
    expect(result().cancellingOrderId).toBeNull();
  });
});
