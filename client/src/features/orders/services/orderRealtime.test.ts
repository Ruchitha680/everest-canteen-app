import { Platform } from 'react-native';

import type { OrderSummary } from '../types';
import {
  realtimeUserOrdersSSESupported,
  subscribeRemoteUserOrders,
  subscribeRemoteUserOrdersSSE,
} from './orderRealtime';
import { subscribeToSseStream } from '../../../services/api/sseClient';

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

type SnapshotHandler = (snapshot: {
  docs: Array<{ id: string; data: () => unknown }>;
}) => void;

const stopSpy = jest.fn();
let capturedNext: SnapshotHandler = () => {};
let capturedError: (() => void) | undefined;

const mockGetFirebaseFirestore = jest.fn(() => ({ fakeDb: true }));
const mockCollection = jest.fn((..._args: unknown[]) => ({ ref: true }));
const mockWhere = jest.fn((..._args: unknown[]) => ({ where: true }));
const mockOrderBy = jest.fn((..._args: unknown[]) => ({ order: true }));
const mockQuery = jest.fn((...args: unknown[]) => args[0]);
const mockOnSnapshot = jest.fn((...args: unknown[]) => {
  capturedNext = args[1] as SnapshotHandler;
  capturedError = args[2] as (() => void) | undefined;
  return stopSpy;
});

jest.mock('firebase/firestore', () => ({
  collection: (...args: unknown[]) => mockCollection(...args),
  where: (...args: unknown[]) => mockWhere(...args),
  orderBy: (...args: unknown[]) => mockOrderBy(...args),
  query: (...args: unknown[]) => mockQuery(...args),
  onSnapshot: (...args: unknown[]) => mockOnSnapshot(...args),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseFirestore: () => mockGetFirebaseFirestore(),
}));

jest.mock('../../../services/api/sseClient', () => ({
  subscribeToSseStream: jest.fn(() => jest.fn()),
}));

const mockSubscribeToSseStream = jest.mocked(subscribeToSseStream);

const DOC = {
  orderId: 'ORD-2633',
  uid: 'user-1',
  status: 'Done',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [],
  amountPaise: 4000,
  currency: 'INR',
};

describe('orderRealtime (009 customer channel)', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    Platform.OS = 'web';
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it('is not supported for the SSE channel on web', () => {
    expect(realtimeUserOrdersSSESupported()).toBe(false);
  });

  it('scopes the snapshot to the signed-in uid, newest first', () => {
    subscribeRemoteUserOrders('user-42', jest.fn());

    expect(mockGetFirebaseFirestore).toHaveBeenCalled();
    expect(mockCollection).toHaveBeenCalledWith({ fakeDb: true }, 'orders');
    expect(mockWhere).toHaveBeenCalledWith('uid', '==', 'user-42');
    expect(mockOrderBy).toHaveBeenNthCalledWith(1, 'createdAt', 'desc');
    expect(mockOrderBy).toHaveBeenNthCalledWith(2, 'orderId', 'desc');
  });

  it('delivers mapped orders and drops malformed docs', () => {
    const seen: OrderSummary[][] = [];
    subscribeRemoteUserOrders('user-1', (orders) => seen.push(orders));

    capturedNext({
      docs: [
        { id: 'doc-good', data: () => DOC },
        { id: 'doc-bad', data: () => ({ orderId: 'incomplete' }) },
      ],
    });

    expect(seen).toHaveLength(1);
    expect(seen[0]).toStrictEqual([
      {
        orderId: 'ORD-2633',
        uid: 'user-1',
        status: 'Done',
        createdAt: '2026-08-24T03:00:00.000Z',
        items: [],
        amountPaise: 4000,
        currency: 'INR',
      },
    ]);
  });

  it('passes unsubscribe through and surfaces errors to the fallback hook', () => {
    const onError = jest.fn();
    const unsubscribe = subscribeRemoteUserOrders('user-1', jest.fn(), onError);

    expect(unsubscribe).toBe(stopSpy);

    capturedError?.();
    expect(onError).toHaveBeenCalledTimes(1);
  });

  describe('SSE view scoping', () => {
    beforeEach(() => {
      Platform.OS = 'android';
      mockSubscribeToSseStream.mockClear();
    });

    function lastStreamOptions(): {
      path: string;
      onPayload: (payload: unknown) => void;
    } {
      const calls = mockSubscribeToSseStream.mock.calls;
      return calls[calls.length - 1]![0];
    }

    it('opens the stream for the requested view only', () => {
      subscribeRemoteUserOrdersSSE(
        jest.fn(),
        undefined,
        undefined,
        'delivered',
      );

      expect(mockSubscribeToSseStream).toHaveBeenCalledWith(
        expect.objectContaining({
          path: '/api/v1/orders/stream?view=delivered',
        }),
      );
    });

    it('keeps the plain stream when no view is asked for', () => {
      subscribeRemoteUserOrdersSSE(jest.fn());

      expect(mockSubscribeToSseStream).toHaveBeenCalledWith(
        expect.objectContaining({ path: '/api/v1/orders/stream' }),
      );
    });

    it('forwards the counts that ride along with the payload', () => {
      const onOrders = jest.fn();
      subscribeRemoteUserOrdersSSE(onOrders, undefined, undefined, 'ongoing');

      lastStreamOptions().onPayload({
        orders: [DOC],
        counts: { ongoing: 2, delivered: 5 },
      });

      expect(onOrders).toHaveBeenCalledWith(
        [expect.objectContaining({ orderId: 'ORD-2633' })],
        { ongoing: 2, delivered: 5 },
      );
    });

    it('drops malformed counts instead of trusting them', () => {
      const onOrders = jest.fn();
      subscribeRemoteUserOrdersSSE(onOrders, undefined, undefined, 'ongoing');

      lastStreamOptions().onPayload({
        orders: [DOC],
        counts: { ongoing: '2' },
      });

      expect(onOrders).toHaveBeenCalledWith(
        [expect.objectContaining({ orderId: 'ORD-2633' })],
        undefined,
      );
    });
  });
});
