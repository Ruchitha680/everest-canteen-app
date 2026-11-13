jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(() => jest.fn()),
  signOut: jest.fn(),
}));

jest.mock('../../../profile/hooks/useNotificationPreference', () => ({
  useNotificationPreference: () => ({
    enabled: true,
    setEnabled: jest.fn(),
  }),
}));

import { act } from 'react';
import { StyleSheet, Text } from 'react-native';
import renderer from 'react-test-renderer';

jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({
    push: mockRouterPush,
    navigate: mockRouterNavigate,
    replace: mockRouterReplace,
    setParams: mockRouterSetParams,
  }),
  useIsFocused: () => true,
  useLocalSearchParams: () => mockLocalSearchParams,
  useNavigation: () => mockNavigation,
  useFocusEffect: (effect: () => void | (() => void)) => {
    mockFocusCallback.current = effect as () => void;
  },
}));

jest.mock('../../../cart/services/cartApi', () => ({
  addItemToCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
  getCart: jest.fn().mockResolvedValue(null),
  removeCartItemLocally: jest
    .fn()
    .mockResolvedValue({ ok: true, synced: false }),
  setCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
}));

jest.mock('../../../cart/services/cartStorage', () => ({
  subscribeToCartStorage: jest.fn(() => jest.fn()),
  loadCartQuantities: jest.fn().mockResolvedValue({}),
  saveCartQuantities: jest.fn().mockResolvedValue(undefined),
  clearCartQuantities: jest.fn().mockResolvedValue(undefined),
  loadCookingRequest: jest.fn().mockResolvedValue(''),
  saveCookingRequest: jest.fn().mockResolvedValue(undefined),
}));

import strings from '../../../../constants/strings.json';
import { lightColors as colors } from '../../../../theme/colors';
import {
  SessionProvider,
  useSession,
} from '../../../auth/context/SessionContext';
import { MenuDataProvider } from '../../../menu/context/MenuDataContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import { OrdersScreen } from './OrdersScreen';
import { listOrders } from '../../services/ordersApi';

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

jest.mock('../../services/ordersApi', () => ({
  listOrders: jest.fn(),
}));

import { EmptyOrdersCard } from '../EmptyOrdersCard/EmptyOrdersCard';
import { CartProvider, useCart } from '../../../cart/context/CartContext';
import type { OrderSummary } from '../../types';

let mockStoredUserOrders: OrderSummary[] | null;
let mockPushUserOrders: (() => void) | undefined;

const mockStopUserOrders = jest.fn();

jest.mock('../../services/userOrdersStorage', () => ({
  USER_ORDERS_STORAGE_KEY: 'orders.user.v1',

  loadUserOrders: () => Promise.resolve(mockStoredUserOrders),

  subscribeToUserOrders: (
    handler: () => void,
    _getAuthToken: () => Promise<string | null>,
  ) => {
    mockPushUserOrders = handler;
    return mockStopUserOrders;
  },
}));

const mockListOrders = jest.mocked(listOrders);

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

beforeEach(() => {
  mockListOrders.mockReset();
  mockStoredUserOrders = null;
  mockPushUserOrders = undefined;
  mockStopUserOrders.mockClear();
  mockRouterPush.mockClear();
  mockRouterNavigate.mockClear();
  mockRouterReplace.mockClear();
  mockRouterSetParams.mockClear();
  mockLocalSearchParams = {};
  mockNavigationFocusCallbacks.length = 0;

  mockSessionUserRef.current = {
    uid: 'user-1',
    getIdToken: async () => 'tok-1',
  };
});

const mockRouterPush = jest.fn();
const mockRouterNavigate = jest.fn();
const mockRouterReplace = jest.fn();
const mockRouterSetParams = jest.fn();
let mockLocalSearchParams: Record<string, string> = {};

const mockFocusCallback: { current: (() => void) | null } = {
  current: null,
};

const mockNavigationFocusCallbacks: Array<() => void> = [];

const mockNavigation = {
  addListener: (event: string, handler: () => void) => {
    if (event === 'focus') {
      mockNavigationFocusCallbacks.push(handler);
    }
    return () => undefined;
  },
};

function CartProbe({
  onState,
}: {
  onState: (quantities: Record<string, number>) => void;
}) {
  const { quantities } = useCart();
  onState(quantities);
  return null;
}

function SessionRoleSetter() {
  const session = useSession();

  return (
    <Text
      onPress={() => {
        session.setRole('user');
      }}
    >
      role
    </Text>
  );
}

async function renderOrders(
  onCart?: (quantities: Record<string, number>) => void,
) {
  let tree!: renderer.ReactTestRenderer;

  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <SessionProvider>
          <MenuDataProvider>
            <CartProvider>
              {onCart ? <CartProbe onState={onCart} /> : null}
              <SessionRoleSetter />
              <OrdersScreen />
            </CartProvider>
          </MenuDataProvider>
        </SessionProvider>
      </ThemeProvider>,
    );
  });

  return tree;
}

describe('OrdersScreen', () => {
  it('searches the active order list by order number and item name', async () => {
    const ongoing: OrderSummary = {
      orderId: 'ORD-SEARCH-1',
      uid: 'user-1',
      userName: 'Ruchitha Employee',
      status: 'Confirmed',
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [
        {
          itemId: 'snacks-poha',
          name: 'Poha',
          unitPriceRupees: 20,
          quantity: 1,
          lineAmountPaise: 2000,
        },
      ],
      amountPaise: 2000,
      currency: 'INR',
    };
    const other: OrderSummary = {
      ...ongoing,
      orderId: 'ORD-OTHER',
      items: [],
    };
    mockStoredUserOrders = [ongoing, other];
    mockListOrders.mockResolvedValue({ orders: [ongoing, other] });

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    const search = tree.root.findByProps({ testID: 'menu-search-input' });
    expect(search.props.placeholder).toBe(strings.orders.searchPlaceholder);

    act(() => {
      search.props.onChangeText('poha');
    });

    expect(
      tree.root.findByProps({ testID: 'order-card-ORD-SEARCH-1' }),
    ).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'order-card-ORD-OTHER' }),
    ).toThrow();

    act(() => {
      search.props.onChangeText('ORD-OTHER');
    });

    expect(
      tree.root.findByProps({ testID: 'order-card-ORD-OTHER' }),
    ).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'order-card-ORD-SEARCH-1' }),
    ).toThrow();

    act(() => {
      search.props.onChangeText('ruchitha employee');
    });

    expect(
      tree.root.findByProps({ testID: 'order-card-ORD-SEARCH-1' }),
    ).toBeDefined();
  });

  it('uses the employee search placeholder when there are no ongoing orders', async () => {
    const delivered: OrderSummary = {
      orderId: 'ORD-DELIVERED-SEARCH',
      uid: 'user-1',
      status: 'Done',
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [],
      amountPaise: 2000,
      currency: 'INR',
    };
    mockStoredUserOrders = [delivered];
    mockListOrders.mockResolvedValue({ orders: [delivered] });

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    expect(
      tree.root.findByProps({ testID: 'menu-search-input' }).props.placeholder,
    ).toBe(strings.orders.searchByOrderOrEmployeePlaceholder);
  });

  it('shows the delivered placeholder only while that tab is active', async () => {
    mockListOrders.mockResolvedValue({
      orders: [
        {
          orderId: 'ORD-ONGOING-1',
          uid: 'user-1',
          status: 'Confirmed',
          createdAt: '2026-08-24T03:00:00.000Z',
          items: [],
          amountPaise: 2000,
          currency: 'INR',
        },
      ],
    });

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(
      tree.root.findByProps({
        testID: 'order-card-ORD-ONGOING-1',
      }),
    ).toBeDefined();

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        children: strings.orders.deliveredEmpty,
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'order-card-ORD-ONGOING-1',
      }),
    ).toThrow();

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-ongoing' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        testID: 'order-card-ORD-ONGOING-1',
      }),
    ).toBeDefined();
  });

  it('does not render badge counts on any status tab', async () => {
    const baseOrder: OrderSummary = {
      orderId: 'ORD-1',
      uid: 'user-1',
      status: 'Confirmed',
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [],
      amountPaise: 2000,
      currency: 'INR',
    };

    mockStoredUserOrders = [
      baseOrder,
      { ...baseOrder, orderId: 'ORD-2' },
      { ...baseOrder, orderId: 'ORD-3', status: 'Done' },
      { ...baseOrder, orderId: 'ORD-4', status: 'Cancelled' },
    ];

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    const options = tree.root.findByType(SegmentedToggle).props
      .options as Array<{ key: string; badge?: number }>;

    expect(options.every((option) => option.badge === undefined)).toBe(true);
  });

  it('resets to the Ongoing tab when the screen regains focus', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        testID: 'status-tab-delivered',
      }).props.accessibilityState.selected,
    ).toBe(true);

    act(() => {
      mockFocusCallback.current?.();
    });

    expect(
      tree.root.findByProps({
        testID: 'status-tab-ongoing',
      }).props.accessibilityState.selected,
    ).toBe(true);

    expect(
      tree.root.findByProps({
        testID: 'status-tab-delivered',
      }).props.accessibilityState.selected,
    ).toBe(false);
  });

  it('resets to the Ongoing tab and the top of the list on refocus', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    act(() => {
      mockFocusCallback.current?.();
    });

    expect(
      tree.root.findByProps({
        testID: 'status-tab-ongoing',
      }).props.accessibilityState.selected,
    ).toBe(true);

    expect(
      tree.root.findByProps({
        testID: 'orders-history-list',
      }),
    ).toBeDefined();
  });

  it('refreshes the order list when the screen regains focus', async () => {
    mockListOrders.mockResolvedValue({ orders: [] });
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    const refreshed: OrderSummary = {
      orderId: 'ORD-REFRESH',
      uid: 'user-1',
      status: 'Confirmed',
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [],
      amountPaise: 2000,
      currency: 'INR',
    };

    mockListOrders.mockClear();
    mockListOrders.mockResolvedValue({ orders: [refreshed] });

    await act(async () => {
      mockNavigationFocusCallbacks.forEach((callback) => callback());
      await flushMicrotasks();
    });

    expect(mockListOrders).toHaveBeenCalledTimes(1);
    expect(
      tree.root.findByProps({ testID: 'order-card-ORD-REFRESH' }),
    ).toBeDefined();
  });

  it('shows the placed-orders empty state on the Ongoing tab when history is empty', async () => {
    mockListOrders.mockResolvedValue({ orders: [] });

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(
      tree.root.findByProps({
        children: strings.orders.activeEmpty,
      }),
    ).toBeDefined();
  });

  it('reorders a delivered order into the cart and opens checkout', async () => {
    const delivered: OrderSummary = {
      orderId: 'ORD-REORDER',
      uid: 'user-1',
      status: 'Done',
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      items: [
        {
          itemId: 'snacks-samosa',
          name: 'Samosa',
          unitPriceRupees: 20,
          quantity: 2,
          lineAmountPaise: 4000,
        },
        {
          itemId: 'drinks-lassi',
          name: 'Lassi',
          unitPriceRupees: 30,
          quantity: 1,
          lineAmountPaise: 3000,
        },
      ],
      amountPaise: 7000,
      currency: 'INR',
    };

    mockListOrders.mockResolvedValue({ orders: [delivered] });

    let latestCart: Record<string, number> = {};
    const tree = await renderOrders((quantities) => {
      latestCart = quantities;
    });

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    act(() => {
      tree.root
        .findByProps({ testID: 'reorder-order-ORD-REORDER' })
        .props.onPress();
    });

    expect(latestCart).toEqual({
      'snacks-samosa': 2,
      'drinks-lassi': 1,
    });
    expect(mockRouterPush).toHaveBeenCalledWith('/checkout?role=user');
    expect(mockRouterNavigate).not.toHaveBeenCalled();
  });

  it('shows the payment success popup for checkout redirect params', async () => {
    mockLocalSearchParams = {
      paymentSuccess: 'true',
      paymentAmount: '₹40.00',
    };
    mockListOrders.mockResolvedValue({ orders: [] });

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(
      tree.root.findByProps({ testID: 'payment-result-popup' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.payments.paymentSuccessTitle }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.payments.paymentSuccess }),
    ).toBeDefined();
    expect(tree.root.findByProps({ children: '₹40.00' })).toBeDefined();
  });

  it('dismissing payment success returns to orders without success params', async () => {
    mockLocalSearchParams = {
      paymentSuccess: 'true',
      paymentAmount: '₹40.00',
    };
    mockListOrders.mockResolvedValue({ orders: [] });

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    act(() => {
      tree.root
        .findByProps({ testID: 'payment-result-popup-primary-action' })
        .props.onPress();
    });

    expect(mockRouterReplace).toHaveBeenCalledWith('/orders?role=user');
    expect(mockRouterPush).not.toHaveBeenCalled();
  });

  it('choosing keep browsing from payment success opens the menu', async () => {
    mockLocalSearchParams = {
      paymentSuccess: 'true',
      paymentAmount: '₹40.00',
    };
    mockListOrders.mockResolvedValue({ orders: [] });

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    act(() => {
      tree.root
        .findByProps({ testID: 'payment-result-popup-secondary-action' })
        .props.onPress();
    });

    expect(mockRouterReplace).toHaveBeenCalledWith('/menu?role=user');
    expect(mockRouterSetParams).toHaveBeenCalledWith({
      paymentSuccess: undefined,
      paymentAmount: undefined,
    });
    expect(
      tree.root.findAllByProps({ testID: 'payment-result-popup' }),
    ).toHaveLength(0);
    expect(mockRouterPush).not.toHaveBeenCalled();
  });
});

describe('OrdersScreen live status sync (009 US3)', () => {
  const CONFIRMED_ORDER: OrderSummary = {
    orderId: 'ORD-1111',
    uid: 'user-1',
    status: 'Confirmed',
    createdAt: '2026-08-24T03:00:00.000Z',
    items: [],
    amountPaise: 2000,
    currency: 'INR',
  };

  const DONE_LATER: OrderSummary = {
    ...CONFIRMED_ORDER,
    orderId: 'ORD-3333',
    status: 'Done',
    createdAt: '2026-08-24T05:00:00.000Z',
  };

  const DONE_EARLIER: OrderSummary = {
    ...CONFIRMED_ORDER,
    orderId: 'ORD-2222',
    status: 'Done',
    createdAt: '2026-08-24T04:00:00.000Z',
  };

  async function renderWithHistory(orders: OrderSummary[]) {
    mockListOrders.mockResolvedValue({ orders });

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    mockListOrders.mockClear();

    return tree;
  }

  it('keeps the delivered stub empty state when nothing is Done', async () => {
    const tree = await renderWithHistory([CONFIRMED_ORDER]);

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        children: strings.orders.deliveredEmpty,
      }),
    ).toBeDefined();
  });

  it('renders Done orders newest-first on the Delivered tab via OrderCard', async () => {
    const tree = await renderWithHistory([
      CONFIRMED_ORDER,
      DONE_LATER,
      DONE_EARLIER,
    ]);

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    expect(() =>
      tree.root.findByProps({
        children: strings.orders.deliveredEmpty,
      }),
    ).toThrow();

    const doneIds = [
      ...new Set(
        tree.root
          .findAll(
            (node) =>
              typeof node.props.testID === 'string' &&
              node.props.testID.startsWith('order-card-'),
          )
          .map((node) => node.props.testID.replace('order-card-', '')),
      ),
    ];

    expect(doneIds).toStrictEqual(['ORD-3333', 'ORD-2222']);
  });

  it('hides Done orders whose completedAt is past the 72h retention window', async () => {
    const now = Date.now();
    const FOUR_DAYS_MS = 4 * 24 * 60 * 60 * 1000;

    const staleDone: OrderSummary = {
      ...CONFIRMED_ORDER,
      orderId: 'ORD-4444',
      status: 'Done',
      createdAt: new Date(now - FOUR_DAYS_MS).toISOString(),
      completedAt: new Date(now - FOUR_DAYS_MS).toISOString(),
    };

    const freshDone: OrderSummary = {
      ...CONFIRMED_ORDER,
      orderId: 'ORD-5555',
      status: 'Done',
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };

    const tree = await renderWithHistory([staleDone, freshDone]);

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        testID: 'order-card-ORD-5555',
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'order-card-ORD-4444',
      }),
    ).toThrow();
  });

  it('shows only Confirmed orders on the Ongoing tab', async () => {
    const tree = await renderWithHistory([CONFIRMED_ORDER, DONE_EARLIER]);

    expect(
      tree.root.findByProps({
        testID: 'order-card-ORD-1111',
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'order-card-ORD-2222',
      }),
    ).toThrow();
  });

  it('flips a card to Delivered from a subscription push without a refetch', async () => {
    const tree = await renderWithHistory([CONFIRMED_ORDER]);

    await act(async () => {
      mockStoredUserOrders = [
        {
          ...CONFIRMED_ORDER,
          status: 'Done',
        },
      ];

      mockPushUserOrders?.();

      await flushMicrotasks();
    });

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        testID: 'order-card-ORD-1111',
      }),
    ).toBeDefined();

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-ongoing' }).props.onPress();
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'order-card-ORD-1111',
      }),
    ).toThrow();

    expect(mockListOrders).not.toHaveBeenCalled();
  });
});

describe('OrdersScreen cancelled status tab', () => {
  const HOUR_MS = 60 * 60 * 1000;
  const FOUR_DAYS_MS = 4 * 24 * HOUR_MS;

  const CONFIRMED_ORDER: OrderSummary = {
    orderId: 'ORD-1111',
    uid: 'user-1',
    status: 'Confirmed',
    createdAt: '2026-08-24T03:00:00.000Z',
    items: [],
    amountPaise: 2000,
    currency: 'INR',
  };

  const cancelledOrder = (
    orderId: string,
    ageMs: number,
    createdAt: string,
  ): OrderSummary => ({
    ...CONFIRMED_ORDER,
    orderId,
    status: 'Cancelled',
    createdAt,
    cancelledAt: new Date(Date.now() - ageMs).toISOString(),
  });

  async function renderWithHistory(orders: OrderSummary[]) {
    mockListOrders.mockResolvedValue({ orders });

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    return tree;
  }

  function openCancelledTab(tree: renderer.ReactTestRenderer): void {
    act(() => {
      tree.root
        .findByProps({
          testID: 'status-tab-cancelled',
        })
        .props.onPress();
    });
  }

  function renderedOrderIds(tree: renderer.ReactTestRenderer): string[] {
    return [
      ...new Set(
        tree.root
          .findAll(
            (node) =>
              typeof node.props.testID === 'string' &&
              node.props.testID.startsWith('order-card-'),
          )
          .map((node) => node.props.testID.replace('order-card-', '')),
      ),
    ];
  }

  it('offers three status tabs', async () => {
    const tree = await renderWithHistory([CONFIRMED_ORDER]);

    expect(
      tree.root.findByProps({
        testID: 'status-tab-ongoing',
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        testID: 'status-tab-delivered',
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        testID: 'status-tab-cancelled',
      }),
    ).toBeDefined();
  });

  it('shows the cancelled empty state when nothing is Cancelled', async () => {
    const tree = await renderWithHistory([CONFIRMED_ORDER]);

    openCancelledTab(tree);

    expect(
      tree.root.findByProps({ testID: 'orders-cancelled-empty' }),
    ).toBeDefined();
  });

  it('lets the cancelled empty card stretch to the full content width', async () => {
    const tree = await renderWithHistory([CONFIRMED_ORDER]);

    openCancelledTab(tree);

    const card = tree.root.findByProps({
      testID: 'orders-cancelled-empty',
    });

    const wrapper = StyleSheet.flatten(card.parent?.props.style);

    expect(wrapper).toBeDefined();
    expect(wrapper.alignItems).not.toBe('center');
    expect(wrapper.alignSelf).not.toBe('center');
    expect(wrapper.width).toBeUndefined();
    expect(wrapper.justifyContent).toBe('center');
  });

  it('lets the delivered empty card stretch to the full content width', async () => {
    const tree = await renderWithHistory([CONFIRMED_ORDER]);

    act(() => {
      tree.root
        .findByProps({
          testID: 'status-tab-delivered',
        })
        .props.onPress();
    });

    const card = tree.root.findByProps({
      testID: 'orders-delivered-empty',
    });

    const wrapper = StyleSheet.flatten(card.parent?.props.style);

    expect(wrapper).toBeDefined();
    expect(wrapper.alignItems).not.toBe('center');
    expect(wrapper.alignSelf).not.toBe('center');
    expect(wrapper.width).toBeUndefined();
    expect(wrapper.justifyContent).toBe('center');
  });

  it('shows one empty state at a time across Ongoing, Delivered and Cancelled', async () => {
    const tree = await renderWithHistory([]);

    expect(
      tree.root.findByProps({
        testID: 'orders-active-empty',
      }).props.message,
    ).toBe(strings.orders.activeEmpty);

    act(() => {
      tree.root
        .findByProps({
          testID: 'status-tab-delivered',
        })
        .props.onPress();
    });

    expect(tree.root.findAllByType(EmptyOrdersCard)).toHaveLength(1);

    expect(
      tree.root.findByProps({
        testID: 'orders-delivered-empty',
      }).props.message,
    ).toBe(strings.orders.deliveredEmpty);

    expect(() =>
      tree.root.findByProps({
        testID: 'orders-active-empty',
      }),
    ).toThrow();

    openCancelledTab(tree);

    expect(tree.root.findAllByType(EmptyOrdersCard)).toHaveLength(1);

    expect(
      tree.root.findByProps({
        testID: 'orders-cancelled-empty',
      }).props.message,
    ).toBe(strings.orders.cancelledEmpty);

    expect(() =>
      tree.root.findByProps({
        testID: 'orders-delivered-empty',
      }),
    ).toThrow();
  });

  it('lists only Cancelled orders, newest-first', async () => {
    const tree = await renderWithHistory([
      CONFIRMED_ORDER,
      {
        ...CONFIRMED_ORDER,
        orderId: 'ORD-9999',
        status: 'Done',
      },
      cancelledOrder('ORD-4001', HOUR_MS, '2026-08-24T02:00:00.000Z'),
      cancelledOrder('ORD-4002', HOUR_MS, '2026-08-24T06:00:00.000Z'),
    ]);

    openCancelledTab(tree);

    expect(() =>
      tree.root.findByProps({
        testID: 'orders-cancelled-empty',
      }),
    ).toThrow();

    expect(renderedOrderIds(tree)).toStrictEqual(['ORD-4002', 'ORD-4001']);
  });

  it('breaks a createdAt tie by order id so ordering is stable', async () => {
    const sameStamp = '2026-08-24T05:00:00.000Z';

    const tree = await renderWithHistory([
      cancelledOrder('ORD-4001', HOUR_MS, sameStamp),
      cancelledOrder('ORD-4002', HOUR_MS, sameStamp),
    ]);

    openCancelledTab(tree);

    expect(renderedOrderIds(tree)).toStrictEqual(['ORD-4002', 'ORD-4001']);
  });

  it('keeps cancelled orders past 72h on the tab (72h window removed)', async () => {
    const tree = await renderWithHistory([
      cancelledOrder('ORD-4001', FOUR_DAYS_MS, '2026-08-20T05:00:00.000Z'),
      cancelledOrder('ORD-4002', HOUR_MS, '2026-08-24T05:00:00.000Z'),
    ]);

    openCancelledTab(tree);

    expect(renderedOrderIds(tree)).toStrictEqual(['ORD-4002', 'ORD-4001']);
  });

  it('keeps a Cancelled order with no cancelledAt rather than dropping it', async () => {
    const noTimestamp: OrderSummary = {
      ...CONFIRMED_ORDER,
      orderId: 'ORD-4003',
      status: 'Cancelled',
      createdAt: '2026-08-24T05:00:00.000Z',
    };

    const tree = await renderWithHistory([noTimestamp]);

    openCancelledTab(tree);

    expect(renderedOrderIds(tree)).toStrictEqual(['ORD-4003']);
  });

  it('badges a cancelled order as Cancelled, not Confirmed', async () => {
    const tree = await renderWithHistory([
      cancelledOrder('ORD-4001', HOUR_MS, '2026-08-24T05:00:00.000Z'),
    ]);

    openCancelledTab(tree);

    const badge = tree.root
      .findByProps({
        testID: 'order-card-ORD-4001',
      })
      .findByProps({
        testID: 'order-status-badge',
      });

    expect(
      badge.findByProps({
        children: strings.orders.cancelled,
      }),
    ).toBeDefined();

    expect(() =>
      badge.findByProps({
        children: strings.orders.confirmed,
      }),
    ).toThrow();
  });

  it('keeps a Cancelled order off the Ongoing tab', async () => {
    const tree = await renderWithHistory([
      cancelledOrder('ORD-4001', HOUR_MS, '2026-08-24T05:00:00.000Z'),
      CONFIRMED_ORDER,
    ]);

    expect(renderedOrderIds(tree)).toStrictEqual(['ORD-1111']);
  });

  it('keeps a Done order off the Cancelled tab', async () => {
    const tree = await renderWithHistory([
      {
        ...CONFIRMED_ORDER,
        orderId: 'ORD-9999',
        status: 'Done',
      },
    ]);

    openCancelledTab(tree);

    expect(
      tree.root.findByProps({
        testID: 'orders-cancelled-empty',
      }),
    ).toBeDefined();
  });

  it('uses the shared solid Reorder style on cancelled cards', async () => {
    const tree = await renderWithHistory([
      cancelledOrder('ORD-CANCELLED', 0, '2026-08-24T03:00:00.000Z'),
    ]);

    openCancelledTab(tree);

    await act(async () => {
      await flushMicrotasks();
    });

    const button = tree.root.findByProps({
      testID: 'reorder-order-ORD-CANCELLED',
    });
    const style = StyleSheet.flatten(button.props.style({ pressed: false }));

    expect(style.backgroundColor).toBe(colors.orderReorderBg);
    expect(style.borderWidth).toBe(0);
  });

  it('refetches from the API when the Cancelled tab opens, not just from cache', async () => {
    const tree = await renderWithHistory([CONFIRMED_ORDER]);

    mockListOrders.mockClear();

    openCancelledTab(tree);

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockListOrders).toHaveBeenCalled();
  });

  it('refetches from the API when the Delivered tab opens', async () => {
    const tree = await renderWithHistory([CONFIRMED_ORDER]);

    mockListOrders.mockClear();

    act(() => {
      tree.root
        .findByProps({
          testID: 'status-tab-delivered',
        })
        .props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockListOrders).toHaveBeenCalled();
  });
});

describe('OrdersScreen cooking requests (016 US3/US4)', () => {
  async function renderOngoing(orders: OrderSummary[]) {
    mockListOrders.mockResolvedValue({ orders });

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    return tree;
  }

  it('renders the saved request once for the order on the customer Ongoing list', async () => {
    const tree = await renderOngoing([
      {
        orderId: 'ORD-5555',
        uid: 'user-1',
        status: 'Confirmed',
        createdAt: '2026-08-24T03:00:00.000Z',
        items: [
          {
            itemId: 'breakfast-aloo-paratha',
            name: 'Aloo Paratha',
            unitPriceRupees: 20,
            quantity: 2,
            lineAmountPaise: 4000,
          },
          {
            itemId: 'drinks-lassi',
            name: 'Lassi',
            unitPriceRupees: 30,
            quantity: 1,
            lineAmountPaise: 3000,
          },
        ],
        amountPaise: 7000,
        currency: 'INR',
        cookingRequest: 'less spicy, no onions',
      },
    ]);

    const block = tree.root.findByProps({
      testID: 'cooking-request',
    });

    expect(
      block.findByProps({
        children: 'less spicy, no onions',
      }),
    ).toBeDefined();

    expect(
      tree.root
        .findAll((node) => node.props.testID === 'cooking-request')
        .filter((node) => typeof node.type === 'string'),
    ).toHaveLength(1);

    const requestLabels = tree.root
      .findAllByType(Text)
      .flatMap((node) =>
        Array.isArray(node.props.children)
          ? node.props.children
          : [node.props.children],
      )
      .filter(
        (child): child is string =>
          child === strings.orders.cookingRequestLabel,
      );

    expect(requestLabels).toHaveLength(0);
  });

  it('renders no request placeholder for an order without a request', async () => {
    const tree = await renderOngoing([
      {
        orderId: 'ORD-5556',
        uid: 'user-1',
        status: 'Confirmed',
        createdAt: '2026-08-24T03:00:00.000Z',
        items: [
          {
            itemId: 'drinks-lassi',
            name: 'Lassi',
            unitPriceRupees: 30,
            quantity: 1,
            lineAmountPaise: 3000,
          },
        ],
        amountPaise: 3000,
        currency: 'INR',
      },
    ]);

    expect(
      tree.root.findAllByProps({
        testID: 'cooking-request',
      }),
    ).toHaveLength(0);

    const labels = tree.root
      .findAllByType(Text)
      .flatMap((node) =>
        Array.isArray(node.props.children)
          ? node.props.children
          : [node.props.children],
      )
      .filter((child): child is string => typeof child === 'string');

    expect(labels).not.toContain(strings.orders.cookingRequestLabel);
  });
});
