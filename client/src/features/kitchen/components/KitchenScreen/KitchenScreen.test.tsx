import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { lightColors as colors } from '../../../../theme/colors';
import {
  SessionProvider,
  useSession,
} from '../../../auth/context/SessionContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { ApiError } from '../../../../services/api/apiClient';
import { KitchenScreen } from './KitchenScreen';
import type { OrderSummary } from '../../../orders/types';
import { formatOrderAmount } from '../../../orders/services/formatOrderAmount';
import { TicketsDataProvider } from '../../../tickets/context/TicketsDataContext';

jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({ push: mockRouterPush }),
}));

jest.mock('../../../menu/context/MenuDataContext', () => ({
  MenuDataProvider: ({ children }: { children: React.ReactNode }) => children,
  useMenuData: () => ({ items: [] }),
}));

jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(() => jest.fn()),
  signOut: jest.fn(),
}));

const mockRouterPush = jest.fn();

const mockSessionUserRef: {
  current: { uid: string; getIdToken: () => Promise<string> } | null;
} = {
  current: {
    uid: 'user-1',
    getIdToken: async () => 'tok-1',
  },
};

jest.mock('../../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({ currentUser: mockSessionUserRef.current }),
  getFirebaseFirestore: () => ({}),
}));

type QueueHandler = (orders: OrderSummary[]) => void;

let mockStoredQueue: OrderSummary[] | null;
let mockPushOrders: QueueHandler | undefined;
const mockStopQueue = jest.fn();

jest.mock('../../services/kitchenQueueStorage', () => ({
  KITCHEN_QUEUE_STORAGE_KEY: 'kitchen.queue.v1',
  loadKitchenQueue: () => Promise.resolve(mockStoredQueue),
  saveKitchenQueue: (orders: OrderSummary[]) => {
    mockStoredQueue = orders;
    return Promise.resolve();
  },
  fetchAndCacheRemoteKitchenQueue: jest.fn().mockResolvedValue(null),
  optimisticallySetOrderStatus: (
    orderId: string,
    status: OrderSummary['status'],
  ) => {
    const queue = mockStoredQueue ?? [];
    mockStoredQueue = queue.map((order) =>
      order.orderId === orderId ? { ...order, status } : order,
    );
    return Promise.resolve();
  },
  optimisticallyRemoveOrder: (orderId: string) => {
    const queue = mockStoredQueue ?? [];
    const removed = queue.find((o) => o.orderId === orderId) ?? null;
    if (removed) {
      mockStoredQueue = queue.filter((o) => o.orderId !== orderId);
    }
    return Promise.resolve(removed);
  },
  subscribeToKitchenQueue: (
    handler: () => void,
    _getAuthToken: () => Promise<string | null>,
  ) => {
    mockPushOrders = (orders) => {
      mockStoredQueue = orders;
      handler();
    };
    return mockStopQueue;
  },
}));

const mockMarkOrderDone = jest.fn();
const mockAcceptOrder = jest.fn();
const mockCancelOrder = jest.fn();
const mockFetchCompleted = jest.fn();
const mockFetchCancelled = jest.fn();

jest.mock('../../services/kitchenApi', () => ({
  fetchPendingKitchenQueue: jest.fn(),
  fetchCompletedKitchenQueue: (...args: unknown[]) =>
    mockFetchCompleted(...args),
  fetchCancelledKitchenQueue: (...args: unknown[]) =>
    mockFetchCancelled(...args),
  markOrderDone: (...args: unknown[]) => mockMarkOrderDone(...args),
  acceptOrder: (...args: unknown[]) => mockAcceptOrder(...args),
  cancelOrder: (...args: unknown[]) => mockCancelOrder(...args),
}));

let mockRefundFeature = false;

jest.mock('../../../../services/featureFlags/FeatureFlagsContext', () => ({
  useFeatureFlags: () => ({
    flags: { refundFeature: mockRefundFeature },
    isLoading: false,
    refresh: jest.fn(),
  }),
}));

const ORDER_A: OrderSummary = {
  orderId: 'ORD-2222',
  uid: 'user-a',
  status: 'Confirmed',
  createdAt: '2026-08-24T04:00:00.000Z',
  items: [
    {
      itemId: 'snacks-samosa',
      name: 'Samosa',
      unitPriceRupees: 20,
      quantity: 2,
      lineAmountPaise: 4000,
    },
  ],
  amountPaise: 4000,
  currency: 'INR',
};

const ORDER_B: OrderSummary = {
  orderId: 'ORD-1111',
  uid: 'user-b',
  status: 'Confirmed',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [
    {
      itemId: 'breakfast-aloo-paratha',
      name: 'Aloo Paratha',
      unitPriceRupees: 20,
      quantity: 1,
      lineAmountPaise: 2000,
    },
  ],
  amountPaise: 2000,
  currency: 'INR',
};

function dialogTexts(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findByProps({ testID: 'order-cancellation-dialog' })
    .findAllByType(Text)
    .flatMap((node) =>
      Array.isArray(node.props.children)
        ? node.props.children
        : [node.props.children],
    )
    .filter((child): child is string => typeof child === 'string');
}

function selectChefReason(tree: renderer.ReactTestRenderer): void {
  act(() => {
    tree.root.findByProps({ testID: 'cancel-reason-0' }).props.onPress();
  });
}

function SessionRoleSetter({ role }: { role: 'user' | 'chef' }) {
  const session = useSession();

  return (
    <Text
      onPress={() => {
        session.setRole(role);
      }}
    >
      role
    </Text>
  );
}

const mountedTrees: renderer.ReactTestRenderer[] = [];

function unmountKitchen(tree: renderer.ReactTestRenderer): void {
  const index = mountedTrees.indexOf(tree);
  if (index >= 0) {
    mountedTrees.splice(index, 1);
  }
  act(() => {
    tree.unmount();
  });
}

async function renderKitchen(
  isCompact = false,
  role: 'user' | 'chef' = 'chef',
) {
  let tree!: renderer.ReactTestRenderer;

  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <SessionProvider>
          <TicketsDataProvider>
            <SessionRoleSetter role={role} />
            <KitchenScreen isCompact={isCompact} />
          </TicketsDataProvider>
        </SessionProvider>
      </ThemeProvider>,
    );
  });

  mountedTrees.push(tree);

  return tree;
}

afterEach(() => {
  for (const tree of mountedTrees.splice(0)) {
    unmountKitchen(tree);
  }
});

beforeEach(() => {
  jest.clearAllMocks();
  mockStoredQueue = null;
  mockPushOrders = undefined;
  mockRefundFeature = false;

  mockFetchCompleted.mockResolvedValue({ orders: [] });
  mockFetchCancelled.mockResolvedValue({ orders: [] });

  mockSessionUserRef.current = {
    uid: 'user-1',
    getIdToken: async () => 'tok-1',
  };
});

describe('KitchenScreen (009 chef queue)', () => {
  it('shows the queue filter and empty state for a chef with no pending orders', async () => {
    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    expect(
      tree.root.findByProps({ testID: 'kitchen-filter-bar' }),
    ).toBeDefined();

    expect(tree.root.findByProps({ testID: 'kitchen-empty' })).toBeDefined();

    expect(
      tree.root.findByProps({ children: strings.kitchen.empty }),
    ).toBeDefined();
  });

  it('renders one card per pending order newest-first without cart actions', async () => {
    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      mockPushOrders?.([ORDER_B, ORDER_A]);
    });

    const cardIds = [
      ...new Set(
        tree.root
          .findAll(
            (node) =>
              typeof node.props.testID === 'string' &&
              node.props.testID.startsWith('kitchen-order-'),
          )
          .map((node) => node.props.testID),
      ),
    ];

    expect(cardIds).toStrictEqual([
      'kitchen-order-ORD-2222',
      'kitchen-order-ORD-1111',
    ]);

    expect(tree.root.findByProps({ children: 'ORD-1111' })).toBeDefined();

    expect(
      tree.root
        .findByProps({ testID: 'kitchen-order-ORD-1111' })
        .findByProps({ children: '₹20.00' }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'kitchen-status-ORD-1111',
      }),
    ).toThrow();

    expect(
      tree.root.findByProps({
        testID: 'mark-done-ORD-1111',
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'accept-order-ORD-1111',
      }),
    ).toThrow();

    expect(() =>
      tree.root.findByProps({
        testID: 'cancel-order-ORD-1111',
      }),
    ).toThrow();

    expect(() => tree.root.findByProps({ children: 'user-b' })).toThrow();

    expect(() =>
      tree.root.findByProps({
        testID: 'place-order-button',
      }),
    ).toThrow();
  });

  it('keeps cancelled orders off the Ongoing tab when the payload includes them', async () => {
    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      mockPushOrders?.([
        ORDER_A,
        {
          ...ORDER_B,
          status: 'Cancelled',
        },
      ]);
    });

    expect(
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-2222',
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-1111',
      }),
    ).toThrow();
  });

  it('shows the order-level cooking request on the chef card', async () => {
    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      mockPushOrders?.([
        {
          ...ORDER_A,
          cookingRequest: 'less spicy, no onions',
        },
      ]);
    });

    const card = tree.root.findByProps({
      testID: 'kitchen-order-ORD-2222',
    });

    expect(() =>
      card.findByProps({
        children: strings.orders.cookingRequestLabel,
      }),
    ).toThrow();

    expect(() =>
      tree.root.findByProps({
        testID: 'kitchen-cooking-request-toggle-ORD-2222',
      }),
    ).toThrow();

    expect(
      tree.root.findByProps({
        testID: 'kitchen-cooking-request-ORD-2222',
      }),
    ).toBeDefined();

    expect(
      card.findByProps({
        children: 'less spicy, no onions',
      }),
    ).toBeDefined();
  });

  it('shows no cooking request block for orders placed without one', async () => {
    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      mockPushOrders?.([ORDER_A]);
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'kitchen-cooking-request-ORD-2222',
      }),
    ).toThrow();
  });

  it('updates live when the subscription pushes a new queue snapshot', async () => {
    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      mockPushOrders?.([ORDER_A]);
    });

    await act(async () => {
      mockPushOrders?.([ORDER_A, ORDER_B]);
    });

    expect(
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-1111',
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'kitchen-empty',
      }),
    ).toThrow();
  });

  it('unsubscribes from queue updates on unmount', async () => {
    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    unmountKitchen(tree);

    expect(mockStopQueue).toHaveBeenCalledTimes(1);
  });

  it('asks signed-out visitors to sign in before seeing the kitchen', async () => {
    mockSessionUserRef.current = null;

    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        children: strings.kitchen.signInRequired,
      }),
    ).toBeDefined();
  });

  it('denies non-chef users access to the kitchen view', async () => {
    const tree = await renderKitchen(false, 'user');

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        children: strings.kitchen.accessDenied,
      }),
    ).toBeDefined();
  });

  it('offers a Cancelled tab to the chef alongside On going and Delivered', async () => {
    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    for (const tab of ['ongoing', 'delivered', 'cancelled']) {
      expect(
        tree.root.findByProps({
          testID: `kitchen-tab-${tab}`,
        }),
      ).toBeDefined();
    }
  });

  it('shows cancelled orders on the Cancelled tab without completion controls', async () => {
    mockFetchCancelled.mockResolvedValue({
      orders: [
        {
          ...ORDER_A,
          status: 'Cancelled',
          cancelledAt: new Date().toISOString(),
        },
      ],
    });

    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    act(() => {
      tree.root
        .findByProps({
          testID: 'kitchen-tab-cancelled',
        })
        .props.onPress();
    });

    await act(async () => {});

    expect(mockFetchCancelled).toHaveBeenCalledWith('tok-1');

    expect(
      tree.root.findByProps({
        testID: 'kitchen-cancelled-list',
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-2222',
      }),
    ).toBeDefined();

    const statusBadge = tree.root.findByProps({
      testID: 'kitchen-status-ORD-2222',
    });

    expect(
      statusBadge.findByProps({
        children: strings.orders.cancelled,
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'mark-done-ORD-2222',
      }),
    ).toThrow();
  });

  it('keeps cancelled orders older than 72h (72h window removed)', async () => {
    mockFetchCancelled.mockResolvedValue({
      orders: [
        {
          ...ORDER_A,
          status: 'Cancelled',
          cancelledAt: '2020-01-01T00:00:00.000Z',
        },
      ],
    });

    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    act(() => {
      tree.root
        .findByProps({
          testID: 'kitchen-tab-cancelled',
        })
        .props.onPress();
    });

    await act(async () => {});

    expect(
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-2222',
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'kitchen-cancelled-empty',
      }),
    ).toThrow();
  });

  it('keeps Confirmed and Done orders out of the Cancelled list', async () => {
    mockFetchCancelled.mockResolvedValue({
      orders: [
        {
          ...ORDER_A,
          status: 'Cancelled',
          cancelledAt: new Date().toISOString(),
        },
        ORDER_B,
        {
          ...ORDER_A,
          orderId: 'ORD-3333',
          status: 'Done',
        },
      ],
    });

    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    act(() => {
      tree.root
        .findByProps({
          testID: 'kitchen-tab-cancelled',
        })
        .props.onPress();
    });

    await act(async () => {});

    expect(
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-2222',
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-1111',
      }),
    ).toThrow();

    expect(() =>
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-3333',
      }),
    ).toThrow();
  });

  it('shows completed orders on the Delivered tab without completion controls', async () => {
    mockFetchCompleted.mockResolvedValue({
      orders: [{ ...ORDER_A, status: 'Done' }],
    });

    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    act(() => {
      tree.root
        .findByProps({
          testID: 'kitchen-tab-delivered',
        })
        .props.onPress();
    });

    await act(async () => {});

    expect(mockFetchCompleted).toHaveBeenCalledWith('tok-1');

    expect(
      tree.root.findByProps({
        testID: 'kitchen-delivered-list',
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-2222',
      }),
    ).toBeDefined();

    const statusBadge = tree.root.findByProps({
      testID: 'kitchen-status-ORD-2222',
    });

    expect(
      statusBadge.findByProps({
        children: strings.orders.done,
      }),
    ).toBeDefined();

    expect(statusBadge.props.style[1].backgroundColor).toBe(colors.lightGreen);

    expect(() =>
      tree.root.findByProps({
        testID: 'mark-done-ORD-2222',
      }),
    ).toThrow();
  });

  it('keeps Confirmed orders out of the Delivered list even if the history call returns them', async () => {
    mockFetchCompleted.mockResolvedValue({
      orders: [{ ...ORDER_A, status: 'Done' }, ORDER_B],
    });

    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    act(() => {
      tree.root
        .findByProps({
          testID: 'kitchen-tab-delivered',
        })
        .props.onPress();
    });

    await act(async () => {});

    expect(
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-2222',
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-1111',
      }),
    ).toThrow();
  });

  it('shows the delivered empty state when nothing is completed', async () => {
    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    act(() => {
      tree.root
        .findByProps({
          testID: 'kitchen-tab-delivered',
        })
        .props.onPress();
    });

    await act(async () => {});

    expect(
      tree.root.findByProps({
        testID: 'kitchen-delivered-empty',
      }),
    ).toBeDefined();
  });
});

describe('KitchenScreen mark-as-delivered (009 US2)', () => {
  async function renderWithQueue() {
    const tree = await renderKitchen();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      mockPushOrders?.([ORDER_A]);
    });

    return tree;
  }

  beforeEach(() => {
    mockMarkOrderDone.mockReset();
  });

  it('renders a mark-as-delivered button per pending card', async () => {
    const tree = await renderWithQueue();

    const button = tree.root.findByProps({
      testID: 'mark-done-ORD-2222',
    });

    expect(button.props.accessibilityLabel).toBe(
      `${strings.kitchen.markAsDelivered} ORD-2222`,
    );

    expect(
      button.findByProps({
        children: strings.kitchen.markAsDelivered,
      }),
    ).toBeDefined();
  });

  it('optimistically removes the card, completes the order, and lists it under Delivered', async () => {
    jest.useFakeTimers();

    mockMarkOrderDone.mockResolvedValue({
      order: {
        ...ORDER_A,
        status: 'Done',
      },
    });

    const tree = await renderWithQueue();

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'mark-done-ORD-2222',
        })
        .props.onPress();

      await jest.advanceTimersByTimeAsync(500);
    });

    expect(mockMarkOrderDone).toHaveBeenCalledWith('tok-1', 'ORD-2222');

    expect(() =>
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-2222',
      }),
    ).toThrow();

    act(() => {
      tree.root
        .findByProps({
          testID: 'kitchen-tab-delivered',
        })
        .props.onPress();
    });

    await act(async () => {});

    const doneCard = tree.root.findByProps({
      testID: 'kitchen-order-ORD-2222',
    });

    expect(
      doneCard.findByProps({
        children: strings.orders.done,
      }),
    ).toBeDefined();

    expect(() =>
      doneCard.findByProps({
        testID: 'mark-done-ORD-2222',
      }),
    ).toThrow();

    jest.useRealTimers();
  });

  it('restores the card with a failure notice when the network fails', async () => {
    mockMarkOrderDone.mockRejectedValue(new ApiError(0, 'NETWORK', 'offline'));

    const tree = await renderWithQueue();

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'mark-done-ORD-2222',
        })
        .props.onPress();
    });

    expect(
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-2222',
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        children: strings.kitchen.markDoneFailed,
      }),
    ).toBeDefined();
  });

  it('clears the busy state after a failure so the chef can retry', async () => {
    mockMarkOrderDone.mockRejectedValueOnce(
      new ApiError(0, 'NETWORK', 'offline'),
    );

    const tree = await renderWithQueue();

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'mark-done-ORD-2222',
        })
        .props.onPress();
    });

    const button = tree.root.findByProps({
      testID: 'mark-done-ORD-2222',
    });

    expect(button.props.disabled).toBe(false);
    expect(button.props.accessibilityState.busy).toBe(false);
    expect(
      button.findByProps({ children: strings.kitchen.markAsDelivered }),
    ).toBeDefined();

    mockMarkOrderDone.mockResolvedValueOnce({
      order: { ...ORDER_A, status: 'Done' },
    });

    jest.useFakeTimers();

    await act(async () => {
      button.props.onPress();
      await jest.advanceTimersByTimeAsync(500);
    });

    jest.useRealTimers();

    expect(mockMarkOrderDone).toHaveBeenCalledTimes(2);
  });

  it('treats a CONFLICT rejection as silent convergence', async () => {
    jest.useFakeTimers();

    mockMarkOrderDone.mockRejectedValue(new ApiError(409, 'CONFLICT', 'done'));

    const tree = await renderWithQueue();

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'mark-done-ORD-2222',
        })
        .props.onPress();

      await jest.advanceTimersByTimeAsync(500);
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-2222',
      }),
    ).toThrow();

    expect(() =>
      tree.root.findByProps({
        children: strings.kitchen.markDoneFailed,
      }),
    ).toThrow();

    jest.useRealTimers();
  });

  it('shows the sign-in notice when the session expires mid-action', async () => {
    mockMarkOrderDone.mockRejectedValue(
      new ApiError(401, 'UNAUTHORIZED', 'expired'),
    );

    const tree = await renderWithQueue();

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'mark-done-ORD-2222',
        })
        .props.onPress();
    });

    expect(
      tree.root.findByProps({
        children: strings.kitchen.signInRequired,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        testID: 'kitchen-order-ORD-2222',
      }),
    ).toBeDefined();
  });

  it('shows the access notice when the chef is no longer allow-listed', async () => {
    mockMarkOrderDone.mockRejectedValue(
      new ApiError(403, 'FORBIDDEN', 'not chef'),
    );

    const tree = await renderWithQueue();

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'mark-done-ORD-2222',
        })
        .props.onPress();
    });

    expect(
      tree.root.findByProps({
        children: strings.kitchen.accessDenied,
      }),
    ).toBeDefined();
  });

  it('issues exactly one API call for a double tap while in flight', async () => {
    jest.useFakeTimers();

    let resolveDone!: (value: unknown) => void;

    mockMarkOrderDone.mockReturnValue(
      new Promise((resolve) => {
        resolveDone = resolve;
      }) as never,
    );

    const tree = await renderWithQueue();

    const press = () =>
      tree.root
        .findByProps({
          testID: 'mark-done-ORD-2222',
        })
        .props.onPress();

    await act(async () => {
      press();
      press();
    });

    await act(async () => {
      resolveDone({
        order: {
          ...ORDER_A,
          status: 'Done',
        },
      });

      await jest.advanceTimersByTimeAsync(500);
    });

    expect(mockMarkOrderDone).toHaveBeenCalledTimes(1);

    jest.useRealTimers();
  });

  describe('refund feature flag on', () => {
    beforeEach(() => {
      mockRefundFeature = true;
    });

    it('renders Cancel and Accept in the header slot and hides the Placed badge', async () => {
      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A, ORDER_B]);
      });

      expect(
        tree.root.findByProps({
          testID: 'accept-order-ORD-2222',
        }),
      ).toBeDefined();

      expect(
        tree.root.findByProps({
          testID: 'cancel-order-ORD-2222',
        }),
      ).toBeDefined();

      expect(() =>
        tree.root.findByProps({
          testID: 'mark-done-ORD-2222',
        }),
      ).toThrow();

      expect(() =>
        tree.root.findByProps({
          testID: 'kitchen-status-ORD-2222',
        }),
      ).toThrow();
    });

    it('confirms before cancelling and only then calls the API', async () => {
      mockCancelOrder.mockResolvedValue({
        order: {
          ...ORDER_A,
          status: 'Cancelled',
          refundStatus: 'processed',
          refundAmountPaise: ORDER_A.amountPaise,
        },
      });

      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A]);
      });

      act(() => {
        tree.root
          .findByProps({
            testID: 'cancel-order-ORD-2222',
          })
          .props.onPress();
      });

      expect(mockCancelOrder).not.toHaveBeenCalled();

      expect(
        tree.root.findByProps({
          testID: 'order-cancellation-dialog',
        }),
      ).toBeDefined();

      expect(
        tree.root.findByProps({
          testID: 'confirm-delete-accept',
        }).props.accessibilityState.disabled,
      ).toBe(true);

      selectChefReason(tree);

      expect(
        tree.root.findByProps({
          testID: 'confirm-delete-accept',
        }).props.accessibilityState.disabled,
      ).toBe(false);

      await act(async () => {
        tree.root
          .findByProps({
            testID: 'confirm-delete-accept',
          })
          .props.onPress();
      });

      expect(mockCancelOrder).toHaveBeenCalledWith(
        'tok-1',
        'ORD-2222',
        'out_of_stock',
      );
    });

    it('closes the dialog without calling the API when "Keep order" is pressed', async () => {
      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A]);
      });

      act(() => {
        tree.root
          .findByProps({
            testID: 'cancel-order-ORD-2222',
          })
          .props.onPress();
      });

      await act(async () => {});

      act(() => {
        tree.root
          .findByProps({
            testID: 'confirm-delete-cancel',
          })
          .props.onPress();
      });

      await act(async () => {});

      expect(() =>
        tree.root.findByProps({
          testID: 'order-cancellation-dialog',
        }),
      ).toThrow();

      expect(mockCancelOrder).not.toHaveBeenCalled();
    });

    it('never renders the uninterpolated "{amount}" template and closes on dismiss', async () => {
      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A]);
      });

      act(() => {
        tree.root
          .findByProps({
            testID: 'cancel-order-ORD-2222',
          })
          .props.onPress();
      });

      await act(async () => {});

      expect(dialogTexts(tree).join(' ')).not.toContain('{amount}');

      act(() => {
        tree.root
          .findByProps({
            testID: 'confirm-delete-cancel',
          })
          .props.onPress();
      });

      await act(async () => {});

      expect(() =>
        tree.root.findByProps({ testID: 'order-cancellation-dialog' }),
      ).toThrow();
    });

    it('accepts without a confirmation dialog', async () => {
      mockAcceptOrder.mockResolvedValue({
        order: {
          ...ORDER_A,
          status: 'Accepted',
        },
      });

      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A]);
      });

      act(() => {
        tree.root
          .findByProps({
            testID: 'accept-order-ORD-2222',
          })
          .props.onPress();
      });

      await act(async () => {});

      expect(() =>
        tree.root.findByProps({
          testID: 'order-cancellation-dialog',
        }),
      ).toThrow();

      expect(mockAcceptOrder).toHaveBeenCalledWith('tok-1', 'ORD-2222');
    });

    it('shows a wait notice instead of opening the cancel dialog while Accept is in flight', async () => {
      let resolveAccept!: (value: unknown) => void;
      mockAcceptOrder.mockReturnValue(
        new Promise((resolve) => {
          resolveAccept = resolve;
        }) as never,
      );

      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A]);
      });

      await act(async () => {
        tree.root
          .findByProps({ testID: 'accept-order-ORD-2222' })
          .props.onPress();
        tree.root
          .findByProps({ testID: 'cancel-order-ORD-2222' })
          .props.onPress();
      });

      expect(() =>
        tree.root.findByProps({ testID: 'order-cancellation-dialog' }),
      ).toThrow();

      expect(
        tree.root.findByProps({ testID: 'kitchen-notice' }).props.children,
      ).toBe(strings.kitchen.actionInProgress);

      await act(async () => {
        resolveAccept({ order: { ...ORDER_A, status: 'Accepted' } });
      });

      expect(
        tree.root.findAllByProps({ testID: 'kitchen-notice' }),
      ).toHaveLength(0);
    });

    it('keeps the cancel dialog open and warns when confirming while Accept is in flight', async () => {
      let resolveAccept!: (value: unknown) => void;
      mockAcceptOrder.mockReturnValue(
        new Promise((resolve) => {
          resolveAccept = resolve;
        }) as never,
      );

      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A]);
      });

      act(() => {
        tree.root
          .findByProps({ testID: 'cancel-order-ORD-2222' })
          .props.onPress();
      });

      await act(async () => {});

      selectChefReason(tree);

      await act(async () => {
        tree.root
          .findByProps({ testID: 'accept-order-ORD-2222' })
          .props.onPress();
      });

      await act(async () => {
        tree.root
          .findByProps({ testID: 'confirm-delete-accept' })
          .props.onPress();
      });

      expect(mockCancelOrder).not.toHaveBeenCalled();

      expect(
        tree.root.findByProps({ testID: 'order-cancellation-dialog' }),
      ).toBeDefined();

      expect(
        tree.root.findByProps({ testID: 'kitchen-notice' }).props.children,
      ).toBe(strings.kitchen.actionInProgress);

      await act(async () => {
        resolveAccept({ order: { ...ORDER_A, status: 'Accepted' } });
      });
    });

    it('names the exact refund amount in the chef dialog', async () => {
      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A]);
      });

      act(() => {
        tree.root
          .findByProps({
            testID: 'cancel-order-ORD-2222',
          })
          .props.onPress();
      });

      await act(async () => {});

      const texts = dialogTexts(tree);
      const joined = texts.join(' ');

      expect(texts).toContain(strings.kitchen.cancelDialogTitle);
      expect(joined).toContain(formatOrderAmount(ORDER_A.amountPaise));
      expect(joined).toContain(strings.kitchen.cancelDialogBody);
      expect(joined).toContain(strings.kitchen.cancelReasonPrompt);
      expect(joined).not.toContain('{amount}');
    });

    it('labels the chef confirm action "Cancel order"', async () => {
      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A]);
      });

      act(() => {
        tree.root
          .findByProps({
            testID: 'cancel-order-ORD-2222',
          })
          .props.onPress();
      });

      await act(async () => {});

      const confirmButton = tree.root.findByProps({
        testID: 'confirm-delete-accept',
      });

      expect(confirmButton.props.accessibilityLabel).toBe(
        strings.kitchen.cancelOrderConfirm,
      );

      expect(confirmButton.props.accessibilityLabel).toBe('Cancel order');
    });

    it('cancels without a refund notice and moves the card to the Cancelled tab', async () => {
      mockCancelOrder.mockResolvedValue({
        order: {
          ...ORDER_A,
          status: 'Cancelled',
          refundStatus: 'processed',
          refundAmountPaise: ORDER_A.amountPaise,
        },
      });

      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A]);
      });

      act(() => {
        tree.root
          .findByProps({
            testID: 'cancel-order-ORD-2222',
          })
          .props.onPress();
      });

      selectChefReason(tree);

      await act(async () => {
        tree.root
          .findByProps({
            testID: 'confirm-delete-accept',
          })
          .props.onPress();
      });

      expect(
        tree.root.findAllByProps({
          testID: 'kitchen-notice',
        }),
      ).toHaveLength(0);

      expect(mockCancelOrder).toHaveBeenCalledWith(
        'tok-1',
        'ORD-2222',
        'out_of_stock',
      );

      expect(() =>
        tree.root.findByProps({
          testID: 'kitchen-order-ORD-2222',
        }),
      ).toThrow();

      expect(() =>
        tree.root.findByProps({
          testID: 'mark-done-ORD-2222',
        }),
      ).toThrow();

      mockFetchCancelled.mockResolvedValue({
        orders: [
          {
            ...ORDER_A,
            status: 'Cancelled',
            cancelledAt: new Date().toISOString(),
          },
        ],
      });

      act(() => {
        tree.root
          .findByProps({
            testID: 'kitchen-tab-cancelled',
          })
          .props.onPress();
      });

      await act(async () => {});

      expect(
        tree.root.findByProps({
          testID: 'kitchen-order-ORD-2222',
        }),
      ).toBeDefined();

      const statusBadge = tree.root.findByProps({
        testID: 'kitchen-status-ORD-2222',
      });

      expect(
        statusBadge.findByProps({
          children: strings.orders.cancelled,
        }),
      ).toBeDefined();

      expect(() =>
        tree.root.findByProps({
          testID: 'mark-done-ORD-2222',
        }),
      ).toThrow();
    });

    it('does not mark the order cancelled when the server refuses with 409', async () => {
      mockCancelOrder.mockRejectedValue(
        new ApiError(409, 'CONFLICT', 'already accepted'),
      );

      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A]);
      });

      act(() => {
        tree.root
          .findByProps({
            testID: 'cancel-order-ORD-2222',
          })
          .props.onPress();
      });

      selectChefReason(tree);

      await act(async () => {
        tree.root
          .findByProps({
            testID: 'confirm-delete-accept',
          })
          .props.onPress();
      });

      expect(
        tree.root.findByProps({
          testID: 'kitchen-notice',
        }).props.children,
      ).toBe(strings.kitchen.cancelNotAllowed);

      expect(
        tree.root.findByProps({
          testID: 'kitchen-order-ORD-2222',
        }),
      ).toBeDefined();
    });

    it('explains an unrefundable order when the server rejects with 422', async () => {
      mockCancelOrder.mockRejectedValue(
        new ApiError(422, 'UNPROCESSABLE', 'no payment record'),
      );

      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A]);
      });

      act(() => {
        tree.root
          .findByProps({
            testID: 'cancel-order-ORD-2222',
          })
          .props.onPress();
      });

      selectChefReason(tree);

      await act(async () => {
        tree.root
          .findByProps({
            testID: 'confirm-delete-accept',
          })
          .props.onPress();
      });

      expect(
        tree.root.findByProps({
          testID: 'kitchen-notice',
        }).props.children,
      ).toBe(strings.kitchen.cancelUnrefundable);
    });

    it('surfaces an inline notice when accept fails', async () => {
      mockAcceptOrder.mockRejectedValue(
        new ApiError(400, 'VALIDATION', 'bad status'),
      );

      const tree = await renderKitchen();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        mockPushOrders?.([ORDER_A]);
      });

      await act(async () => {
        tree.root
          .findByProps({
            testID: 'accept-order-ORD-2222',
          })
          .props.onPress();
      });

      expect(
        tree.root.findByProps({
          testID: 'kitchen-notice',
        }).props.children,
      ).toBe(strings.kitchen.acceptFailed);
    });
  });
});
