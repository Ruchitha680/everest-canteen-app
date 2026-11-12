import { act } from 'react';
import renderer from 'react-test-renderer';

import { useSession } from '../../auth/context/SessionContext';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { listOrders } from '../services/ordersApi';
import {
  loadUserOrders,
  subscribeToUserOrders,
} from '../services/userOrdersStorage';
import type { OrderSummary } from '../types';
import { useOrdersHistory } from './useOrdersHistory';

jest.mock('../../auth/context/SessionContext', () => ({
  useSession: jest.fn(),
}));
jest.mock('../../menu/services/menuApi', () => ({
  remoteSyncEnabled: jest.fn(),
}));
jest.mock('../services/ordersApi', () => ({
  listOrders: jest.fn(),
}));
jest.mock('../services/userOrdersStorage', () => ({
  loadUserOrders: jest.fn(),
  subscribeToUserOrders: jest.fn(),
}));

const mockUseSession = jest.mocked(useSession);
const mockRemoteSyncEnabled = jest.mocked(remoteSyncEnabled);
const mockListOrders = jest.mocked(listOrders);
const mockLoadUserOrders = jest.mocked(loadUserOrders);
const mockSubscribeToUserOrders = jest.mocked(subscribeToUserOrders);

function makeOrder(overrides: Partial<OrderSummary> = {}): OrderSummary {
  return {
    orderId: 'ORD-100001',
    uid: 'user-1',
    status: 'Confirmed',
    createdAt: '2026-08-24T03:00:00.000Z',
    items: [],
    amountPaise: 2000,
    currency: 'INR',
    ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((next) => {
    resolve = next;
  });
  return { promise, resolve };
}

let latest: ReturnType<typeof useOrdersHistory> | null = null;

function Probe() {
  latest = useOrdersHistory({ statusTab: 'ongoing' });
  return null;
}

async function renderProbe() {
  await act(async () => {
    renderer.create(<Probe />);
  });
}

describe('useOrdersHistory', () => {
  beforeEach(() => {
    latest = null;
    mockRemoteSyncEnabled.mockReturnValue(true);
    mockUseSession.mockReturnValue({
      user: { uid: 'user-1', email: 'user@example.com' },
      getIdToken: async () => 'token',
    } as ReturnType<typeof useSession>);
    mockSubscribeToUserOrders.mockReturnValue(() => undefined);
  });

  it('keeps loaded orders visible while a focus refresh is in flight', async () => {
    const cached = makeOrder();
    const refreshed = makeOrder({ orderId: 'ORD-100002' });
    const pending = deferred<{ orders: OrderSummary[] }>();

    mockLoadUserOrders.mockResolvedValue([cached]);
    mockListOrders.mockResolvedValueOnce({ orders: [cached] });

    await renderProbe();

    expect(latest?.ordersLoaded).toBe(true);
    expect(latest?.orders).toEqual([cached]);

    mockListOrders.mockReturnValueOnce(pending.promise);

    await act(async () => {
      latest?.refreshOrders();
      await Promise.resolve();
    });

    expect(latest?.ordersLoaded).toBe(true);
    expect(latest?.orders).toEqual([cached]);

    await act(async () => {
      pending.resolve({ orders: [refreshed] });
      await pending.promise;
    });

    expect(latest?.ordersLoaded).toBe(true);
    expect(latest?.orders).toEqual([refreshed]);
  });
});
