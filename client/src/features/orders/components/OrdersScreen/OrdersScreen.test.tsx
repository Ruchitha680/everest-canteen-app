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
  useRouter: () => ({ push: mockRouterPush }),
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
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
  loadCartQuantities: jest.fn().mockResolvedValue({}),
  saveCartQuantities: jest.fn().mockResolvedValue(undefined),
  clearCartQuantities: jest.fn().mockResolvedValue(undefined),
  loadCookingRequest: jest.fn().mockResolvedValue(''),
  saveCookingRequest: jest.fn().mockResolvedValue(undefined),
}));

import strings from '../../../../constants/strings.json';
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

jest.mock('../../../payments/services/paymentsApi', () => ({
  createCheckoutSession: jest.fn(),
  confirmAndCreateOrder: jest.fn(),
  resolvePaymentStatus: jest.fn(),
}));

jest.mock('../../../payments/services/pendingPaymentStorage', () => ({
  storePendingPayment: jest.fn((id: string) => {
    mockPendingRazorpayOrderId.push(id);
    return Promise.resolve();
  }),
  clearPendingPayment: jest.fn(() => {
    mockPendingRazorpayOrderId.length = 0;
    return Promise.resolve();
  }),
  readPendingPayment: jest.fn(() =>
    Promise.resolve(mockPendingRazorpayOrderId[0] ?? null),
  ),
}));

jest.mock('../../../payments/services/razorpayCheckout', () => ({
  openCheckout: jest.fn(),
  isNativeRazorpayAvailable: jest.fn(() => false),
}));

jest.mock('../../services/ordersApi', () => ({
  listOrders: jest.fn(),
}));

import { EmptyOrdersCard } from '../EmptyOrdersCard/EmptyOrdersCard';
import type { OrderSummary } from '../../types';

let mockStoredUserOrders: OrderSummary[] | null;
let mockPushUserOrders: (() => void) | undefined;
let mockCookingRequest = '';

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
  mockCookingRequest = '';
  mockStopUserOrders.mockClear();

  mockSessionUserRef.current = {
    uid: 'user-1',
    getIdToken: async () => 'tok-1',
  };
});

const mockRouterPush = jest.fn();

const mockFocusCallback: { current: (() => void) | null } = {
  current: null,
};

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

function TapToAdd({
  itemId,
  label = 'add',
}: {
  itemId: string;
  label?: string;
}) {
  const { increment } = useCart();

  return (
    <Text
      onPress={() => {
        increment(itemId);
      }}
    >
      {label}
    </Text>
  );
}

function SetCookingRequest({ value }: { value: string }) {
  const { setCookingRequest } = useCart();

  return (
    <Text
      onPress={() => {
        setCookingRequest(value);
      }}
    >
      set-request
    </Text>
  );
}

async function renderOrders(isCompact = false) {
  let tree!: renderer.ReactTestRenderer;

  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <SessionProvider>
          <MenuDataProvider>
            <CartProvider>
              <PaymentLockProvider>
                <SessionRoleSetter />
                <TapToAdd itemId="breakfast-aloo-paratha" />
                <TapToAdd itemId="snacks-samosa" label="add-samosa" />
                <SetCookingRequest value={mockCookingRequest} />
                <OrdersScreen isCompact={isCompact} />
              </PaymentLockProvider>
            </CartProvider>
          </MenuDataProvider>
        </SessionProvider>
      </ThemeProvider>,
    );
  });

  return tree;
}

describe('OrdersScreen', () => {
  it('shows a cart icon and the empty message while the cart is empty', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    expect(
      tree.root.findByProps({ children: strings.orders.title }),
    ).toBeDefined();

    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();

    expect(
      tree.root.findByProps({ children: strings.orders.empty }),
    ).toBeDefined();
  });

  it('lists items with a stepper, unique-item count and grand total', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    const add = tree.root.findByProps({ children: 'add' });

    await act(async () => {
      add.props.onPress();
    });

    await act(async () => {
      add.props.onPress();
    });

    expect(
      tree.root.findByProps({ children: strings.orders.title }),
    ).toBeDefined();

    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();

    expect(
      tree.root.findByProps({
        testID: 'cart-stepper-breakfast-aloo-paratha',
      }).props.quantity,
    ).toBe(2);

    expect(
      tree.root.findAllByProps({ children: '₹20' }).length,
    ).toBeGreaterThanOrEqual(1);

    expect(
      tree.root.findByProps({
        children: `Total · ${strings.orders.itemsCountOther.replace(
          '{count}',
          '2',
        )}`,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        testID: 'orders-grand-total',
      }).props.children,
    ).toBe('₹40.00');
  });

  it('updates the grand total from the stepper and removes at minimum quantity', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    const add = tree.root.findByProps({ children: 'add' });

    await act(async () => {
      add.props.onPress();
    });

    const stepperId = 'cart-stepper-breakfast-aloo-paratha';

    act(() => {
      tree.root
        .findByProps({ testID: `${stepperId}-increment` })
        .props.onPress();
    });

    expect(
      tree.root.findByProps({
        testID: 'orders-grand-total',
      }).props.children,
    ).toBe('₹40.00');

    act(() => {
      tree.root
        .findByProps({ testID: `${stepperId}-decrement` })
        .props.onPress();
    });

    expect(
      tree.root.findByProps({
        testID: 'orders-grand-total',
      }).props.children,
    ).toBe('₹20.00');

    act(() => {
      tree.root
        .findByProps({ testID: `${stepperId}-decrement` })
        .props.onPress();
    });

    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();
  });

  it('removes an item instantly through its cross button', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'cart-remove-breakfast-aloo-paratha',
        })
        .props.onPress();
    });

    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'orders-grand-total',
      }),
    ).toThrow();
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

  it('reads the ongoing badge from the counts the server sent', async () => {
    mockListOrders.mockResolvedValue({
      orders: [PAID_ORDER],
      counts: { ongoing: 7, delivered: 3 },
    });

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    const options = tree.root.findByType(SegmentedToggle).props
      .options as Array<{ key: string; badge?: number }>;

    expect(options.find((option) => option.key === 'ongoing')?.badge).toBe(7);
  });

  it('derives the ongoing badge from the list when no counts arrive', async () => {
    const paidOrder: OrderSummary = {
      orderId: 'ORD-1',
      uid: 'user-1',
      status: 'Confirmed',
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [],
      amountPaise: 2000,
      currency: 'INR',
    };

    mockStoredUserOrders = [
      paidOrder,
      {
        ...paidOrder,
        orderId: 'ORD-2',
        razorpayOrderId: undefined,
      },
      {
        ...paidOrder,
        orderId: 'ORD-3',
        status: 'Done',
      },
    ];

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    const options = tree.root.findByType(SegmentedToggle).props
      .options as Array<{ key: string; badge?: number }>;

    expect(options.find((option) => option.key === 'ongoing')?.badge).toBe(2);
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

  it('sums quantities across products for the total item count', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    const addParatha = tree.root.findByProps({ children: 'add' });
    const addSamosa = tree.root.findByProps({ children: 'add-samosa' });

    await act(async () => {
      addParatha.props.onPress();
    });

    await act(async () => {
      addParatha.props.onPress();
    });

    await act(async () => {
      addSamosa.props.onPress();
    });

    expect(
      tree.root.findByProps({
        children: `Total · ${strings.orders.itemsCountOther.replace(
          '{count}',
          '3',
        )}`,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        testID: 'orders-grand-total',
      }).props.children,
    ).toBe('₹55.00');
  });

  it('uses singular wording when exactly one item is in the cart', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        children: `Total · ${strings.orders.itemsCountOne.replace(
          '{count}',
          '1',
        )}`,
      }),
    ).toBeDefined();
  });

  it('renders a place order button whose amount matches the cart total', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    const addParatha = tree.root.findByProps({ children: 'add' });
    const addSamosa = tree.root.findByProps({ children: 'add-samosa' });

    await act(async () => {
      addParatha.props.onPress();
    });

    await act(async () => {
      addSamosa.props.onPress();
    });

    const button = tree.root.findByProps({
      testID: 'place-order-button',
    });

    expect(button.props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: false }),
    );

    const rawDesktopStyle =
      typeof button.props.style === 'function'
        ? button.props.style({ pressed: false })
        : button.props.style;

    const desktopStyle = Array.isArray(rawDesktopStyle)
      ? rawDesktopStyle.find(Boolean)
      : rawDesktopStyle;

    expect(desktopStyle).toEqual(
      expect.objectContaining({
        borderRadius: 18,
        minHeight: 48,
      }),
    );

    expect(desktopStyle.backgroundColor).toBeDefined();

    expect(
      tree.root.findByProps({
        testID: 'place-order-label',
        children: strings.orders.placeOrder,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        testID: 'place-order-amount',
        children: '₹35.00',
      }),
    ).toBeDefined();
  });

  it('sizes the place order button for compact screens', async () => {
    const tree = await renderOrders(true);

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    const button = tree.root.findByProps({
      testID: 'place-order-button',
    });

    const rawCompactStyle =
      typeof button.props.style === 'function'
        ? button.props.style({ pressed: false })
        : button.props.style;

    const compactStyle = Array.isArray(rawCompactStyle)
      ? rawCompactStyle.find(Boolean)
      : rawCompactStyle;

    expect(compactStyle).toEqual(
      expect.objectContaining({
        minHeight: 48,
        borderRadius: 18,
      }),
    );
  });

  it('offers no place order action while the cart is empty', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        testID: 'place-order-button',
      }),
    ).toBeDefined();

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'cart-remove-breakfast-aloo-paratha',
        })
        .props.onPress();
    });

    expect(
      tree.root.findByProps({
        testID: 'orders-empty',
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'place-order-button',
      }),
    ).toThrow();
  });

  it('places an order: session, sheet, confirmation, cart reset and ticket on the Ongoing tab', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);

    mockOpenCheckout.mockResolvedValue({
      kind: 'success',
      confirmation: CONFIRMATION,
    });

    mockConfirmAndCreateOrder.mockResolvedValue({
      order: { orderId: 'ORD-2633' },
    });

    mockListOrders.mockResolvedValue({
      orders: [
        {
          orderId: 'ORD-2633',
          uid: 'user-1',
          status: 'Confirmed',
          createdAt: new Date().toISOString(),
          items: [],
          amountPaise: 4000,
          currency: 'INR',
        },
      ],
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockCreateCheckoutSession).toHaveBeenCalledWith(
      [{ itemId: 'breakfast-aloo-paratha', quantity: 2 }],
      'tok-1',
      '',
    );

    expect(mockOpenCheckout).toHaveBeenCalledWith(
      SESSION,
      expect.objectContaining({
        onDismiss: expect.any(Function),
      }),
    );

    expect(mockConfirmAndCreateOrder).toHaveBeenCalledWith(
      CONFIRMATION,
      'tok-1',
    );

    expect(mockListOrders).toHaveBeenCalledWith('tok-1', 'ongoing');

    expect(
      tree.root.findByProps({
        testID: 'order-card-ORD-2633',
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'orders-payment-message',
      }),
    ).toThrow();

    expect(
      tree.root.findByProps({
        testID: 'orders-empty',
      }),
    ).toBeDefined();
  });

  it('shows the loader immediately after payment succeeds so the cart never flashes back', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);

    mockOpenCheckout.mockResolvedValue({
      kind: 'success',
      confirmation: CONFIRMATION,
    });

    mockConfirmAndCreateOrder.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(
      tree.root.findByProps({
        testID: 'order-processing',
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        children: 'Aloo Paratha',
      }),
    ).toThrow();

    expect(() =>
      tree.root.findByProps({
        testID: 'place-order-button',
      }),
    ).toThrow();
  });

  it('shows the redirect loader while Razorpay is opening', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);
    mockOpenCheckout.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(
      tree.root.findByProps({
        testID: 'payment-redirect-overlay',
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        children: strings.payments.redirectingToPayment,
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        testID: 'order-processing',
      }),
    ).toThrow();
  });

  it('shows the cancellation message as soon as Razorpay is dismissed', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);

    mockOpenCheckout.mockImplementation((_session, options) => {
      options?.onDismiss?.();
      return new Promise(() => {});
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(
      tree.root.findAllByProps({
        children: strings.payments.paymentCancelledChecking,
      }),
    ).not.toHaveLength(0);

    expect(
      tree.root.findAllByProps({
        children: strings.payments.redirectingToPayment,
      }),
    ).toHaveLength(0);
  });

  it('shows the cancellation message while cancellation status is being resolved', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);
    mockOpenCheckout.mockResolvedValue({ kind: 'cancelled' });
    mockResolvePaymentStatus.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(
      tree.root.findAllByProps({
        children: strings.payments.paymentCancelledChecking,
      }),
    ).not.toHaveLength(0);

    expect(
      tree.root.findAllByProps({
        children: strings.payments.redirectingToPayment,
      }),
    ).toHaveLength(0);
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

  it('asks for a real sign-in instead of attempting payment without a session', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockSessionUserRef.current = null;

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'orders-payment-message',
      }),
    ).toThrow();

    expect(mockCreateCheckoutSession).not.toHaveBeenCalled();
  });

  it('shows the not-completed pop-up and keeps the cart when resolution is unreachable after dismissal', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);
    mockOpenCheckout.mockResolvedValue({ kind: 'unconfirmed' });

    mockResolvePaymentStatus.mockRejectedValue(
      new ApiError(0, 'NETWORK', 'Network request failed'),
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockConfirmAndCreateOrder).not.toHaveBeenCalled();

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentNotCompletedTitle,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentNotCompleted,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        children: 'Aloo Paratha',
      }),
    ).toBeDefined();

    const button = tree.root.findByProps({
      testID: 'place-order-button',
    });

    expect(button.props.accessibilityState.disabled).toBe(false);
  });

  it('stays silent and keeps the cart when the provider reports a failed payment', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);

    mockOpenCheckout.mockResolvedValue({
      kind: 'failed',
      message: 'gateway timeout',
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'orders-payment-message',
      }),
    ).toThrow();

    expect(mockConfirmAndCreateOrder).not.toHaveBeenCalled();

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-ongoing' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        children: 'Aloo Paratha',
      }),
    ).toBeDefined();
  });

  it('does not claim success when order confirmation is rejected and the order is not confirmed', async () => {
    let tree!: renderer.ReactTestRenderer;

    try {
      tree = await renderOrders();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        await tree.root.findByProps({ children: 'add' }).props.onPress();
      });

      mockCreateCheckoutSession.mockResolvedValue(SESSION);

      mockOpenCheckout.mockResolvedValue({
        kind: 'success',
        confirmation: CONFIRMATION,
      });

      mockConfirmAndCreateOrder.mockRejectedValue(
        new Error('Invalid payment signature'),
      );

      await act(async () => {
        tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
      });

      await act(async () => {
        await flushMicrotasks();
      });

      expect(mockConfirmAndCreateOrder).toHaveBeenCalledTimes(1);

      expect(() =>
        tree.root.findByProps({
          children: strings.payments.paymentSuccessTitle,
        }),
      ).toThrow();

      expect(() =>
        tree.root.findByProps({
          children: strings.payments.paymentSuccess,
        }),
      ).toThrow();
    } finally {
      if (tree) {
        act(() => {
          tree.unmount();
        });
      }
    }
  });

  it('shows the success pop-up only after the order appears in the UI list', async () => {
    let tree!: renderer.ReactTestRenderer;

    try {
      tree = await renderOrders();

      act(() => {
        tree.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        await tree.root.findByProps({ children: 'add' }).props.onPress();
      });

      mockCreateCheckoutSession.mockResolvedValue(SESSION);

      mockOpenCheckout.mockResolvedValue({
        kind: 'success',
        confirmation: CONFIRMATION,
      });

      mockConfirmAndCreateOrder.mockRejectedValue(
        new ApiError(0, 'NETWORK', 'Network request failed'),
      );

      mockResolvePaymentStatus.mockResolvedValue({ paid: true });
      mockListOrders.mockResolvedValue({ orders: [] });

      await act(async () => {
        tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
      });

      await act(async () => {
        await flushMicrotasks();
      });

      expect(mockConfirmAndCreateOrder).toHaveBeenCalledTimes(1);

      expect(mockResolvePaymentStatus).toHaveBeenCalledWith(
        SESSION.razorpayOrderId,
        'tok-1',
      );

      expect(() =>
        tree.root.findByProps({
          children: strings.payments.paymentSuccessTitle,
        }),
      ).toThrow();

      await act(async () => {
        mockStoredUserOrders = [PAID_ORDER];
        mockPushUserOrders?.();
        await flushMicrotasks();
      });

      expect(
        tree.root.findByProps({
          children: strings.payments.paymentSuccessTitle,
        }),
      ).toBeDefined();

      expect(
        tree.root.findByProps({
          children: strings.payments.paymentSuccess,
        }),
      ).toBeDefined();
    } finally {
      if (tree) {
        act(() => {
          tree.unmount();
        });
      }
    }
  });

  it('treats an unconfirmed (dismissed) checkout that Razorpay never paid as retryable and keeps the cart', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);
    mockOpenCheckout.mockResolvedValue({ kind: 'unconfirmed' });
    mockResolvePaymentStatus.mockResolvedValue({ paid: false });

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockConfirmAndCreateOrder).not.toHaveBeenCalled();

    expect(mockResolvePaymentStatus).toHaveBeenCalledWith(
      SESSION.razorpayOrderId,
      'tok-1',
      undefined,
    );

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentNotCompletedTitle,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        children: 'Aloo Paratha',
      }),
    ).toBeDefined();
  });

  it('shows "Payment Successful" and clears the cart when Razorpay confirms a dismissed checkout', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);
    mockOpenCheckout.mockResolvedValue({ kind: 'unconfirmed' });
    mockResolvePaymentStatus.mockResolvedValue({ paid: true });
    mockListOrders.mockResolvedValue({ orders: [PAID_ORDER] });

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockConfirmAndCreateOrder).not.toHaveBeenCalled();

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentSuccessTitle,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentSuccess,
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        children: 'Aloo Paratha',
      }),
    ).toThrow();

    expect(
      tree.root.findByProps({
        testID: 'orders-empty',
      }),
    ).toBeDefined();
  });

  it('keeps reconciling a dropped checkout while showing the failure pop-up until the order is created', async () => {
    jest.useFakeTimers();

    let tree: renderer.ReactTestRenderer | null = null;

    try {
      tree = await renderOrders();

      act(() => {
        tree!.root.findByProps({ children: 'role' }).props.onPress();
      });

      await act(async () => {
        await tree!.root.findByProps({ children: 'add' }).props.onPress();
      });

      mockCreateCheckoutSession.mockResolvedValue(SESSION);
      mockOpenCheckout.mockResolvedValue({ kind: 'unconfirmed' });

      mockResolvePaymentStatus.mockRejectedValueOnce(
        new ApiError(0, 'NETWORK', 'Network request failed'),
      );

      mockResolvePaymentStatus.mockResolvedValue({ paid: true });

      await act(async () => {
        await tree!.root
          .findByProps({ testID: 'place-order-button' })
          .props.onPress();
      });

      expect(
        tree!.root.findByProps({
          children: strings.payments.paymentNotCompletedTitle,
        }),
      ).toBeDefined();

      expect(
        tree!.root.findByProps({
          children: strings.payments.paymentNotCompleted,
        }),
      ).toBeDefined();

      await act(async () => {
        jest.advanceTimersByTime(2500);
      });

      expect(mockResolvePaymentStatus).toHaveBeenCalledTimes(2);

      expect(
        tree!.root.findByProps({
          children: strings.payments.paymentNotCompletedTitle,
        }),
      ).toBeDefined();

      expect(() =>
        tree!.root.findByProps({
          children: 'Aloo Paratha',
        }),
      ).toThrow();
    } finally {
      if (tree) {
        act(() => {
          tree!.unmount();
        });
      }

      jest.useRealTimers();
    }
  });

  it('reconciles a remembered payment on mount and creates the order', async () => {
    mockPendingRazorpayOrderId.push(SESSION.razorpayOrderId);
    mockResolvePaymentStatus.mockResolvedValue({ paid: true });
    mockListOrders.mockResolvedValue({ orders: [PAID_ORDER] });

    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <SessionProvider>
            <MenuDataProvider>
              <CartProvider>
                <PaymentLockProvider>
                  <SessionRoleSetter />
                  <TapToAdd itemId="breakfast-aloo-paratha" />
                  <OrdersScreen isCompact={false} />
                </PaymentLockProvider>
              </CartProvider>
            </MenuDataProvider>
          </SessionProvider>
        </ThemeProvider>,
      );
    });

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockResolvePaymentStatus).toHaveBeenCalledWith(
      SESSION.razorpayOrderId,
      'tok-1',
    );

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentSuccessTitle,
      }),
    ).toBeDefined();

    expect(mockPendingRazorpayOrderId).toHaveLength(0);
  });

  it('reconciles a remembered payment silently on tab return (no success pop-up)', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockPendingRazorpayOrderId.push(SESSION.razorpayOrderId);
    mockResolvePaymentStatus.mockResolvedValue({ paid: true });

    document.dispatchEvent(new Event('visibilitychange'));

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockResolvePaymentStatus).toHaveBeenCalledWith(
      SESSION.razorpayOrderId,
      'tok-1',
    );

    expect(() =>
      tree.root.findByProps({
        children: 'Aloo Paratha',
      }),
    ).toThrow();

    expect(
      tree.root.findByProps({
        testID: 'orders-empty',
      }),
    ).toBeDefined();

    expect(mockPendingRazorpayOrderId).toHaveLength(0);

    expect(() =>
      tree.root.findByProps({
        children: strings.payments.paymentSuccessTitle,
      }),
    ).toThrow();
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

    expect(
      tree.root.findByProps({
        testID: 'orders-delivered-heading',
      }).props.children,
    ).toBe(strings.orders.delivered);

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

  it('shows a success pop-up after the order is confirmed', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);

    mockOpenCheckout.mockResolvedValue({
      kind: 'success',
      confirmation: CONFIRMATION,
    });

    mockConfirmAndCreateOrder.mockResolvedValue({
      order: { orderId: 'ORD-SUCCESS' },
    });

    mockListOrders.mockResolvedValue({
      orders: [
        {
          orderId: 'ORD-SUCCESS',
          uid: 'user-1',
          status: 'Confirmed',
          createdAt: '2026-08-24T03:00:00.000Z',
          items: [],
          amountPaise: 4000,
          currency: 'INR',
        },
      ],
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    const popup = tree.root.findByProps({
      testID: 'payment-result-popup',
    });

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentSuccessTitle,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentSuccess,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        testID: 'payment-result-icon',
      }).props.name,
    ).toBe('check-circle');

    expect(popup).toBeDefined();
  });

  it('shows an error pop-up when the checkout is cancelled and Razorpay never paid', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);

    mockOpenCheckout.mockResolvedValue({
      kind: 'cancelled',
    });

    mockResolvePaymentStatus.mockResolvedValue({
      paid: false,
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockResolvePaymentStatus).toHaveBeenCalledWith(
      SESSION.razorpayOrderId,
      'tok-1',
      undefined,
    );

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentCancelledTitle,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentCancelled,
      }),
    ).toBeDefined();

    expect(mockConfirmAndCreateOrder).not.toHaveBeenCalled();
  });

  it('shows the payment-failed pop-up when a cancelled checkout cannot be verified', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);

    mockOpenCheckout.mockResolvedValue({
      kind: 'cancelled',
    });

    mockResolvePaymentStatus.mockRejectedValue(
      new ApiError(0, 'NETWORK', 'Network request failed'),
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockConfirmAndCreateOrder).not.toHaveBeenCalled();

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentCancelledTitle,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentCancelled,
      }),
    ).toBeDefined();

    expect(
      tree.root.findByProps({
        children: 'Aloo Paratha',
      }),
    ).toBeDefined();
  });

  it('shows "Payment Successful" when a dismissed native sheet actually paid', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);

    mockOpenCheckout.mockResolvedValue({
      kind: 'cancelled',
    });

    mockResolvePaymentStatus.mockResolvedValue({
      paid: true,
    });

    mockListOrders.mockResolvedValue({
      orders: [PAID_ORDER],
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockConfirmAndCreateOrder).not.toHaveBeenCalled();

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentSuccessTitle,
      }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({
        children: 'Aloo Paratha',
      }),
    ).toThrow();

    expect(
      tree.root.findByProps({
        testID: 'orders-empty',
      }),
    ).toBeDefined();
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
      tree.root.findByProps({
        testID: 'orders-cancelled-heading',
      }).props.children,
    ).toBe(strings.orders.cancelled);

    expect(
      tree.root.findByProps({
        testID: 'orders-cancelled-empty',
      }),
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

    expect(tree.root.findAllByType(EmptyOrdersCard)).toHaveLength(1);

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

  async function placeSingleItemOrder() {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);

    mockOpenCheckout.mockResolvedValue({
      kind: 'success',
      confirmation: CONFIRMATION,
    });

    mockConfirmAndCreateOrder.mockResolvedValue({
      order: { orderId: 'ORD-2633' },
    });

    mockListOrders.mockResolvedValue({
      orders: [],
    });

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'place-order-button',
        })
        .props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    return tree;
  }

  async function placeOrderWithRequest() {
    mockCookingRequest = 'less spicy, no onions';

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    await act(async () => {
      tree.root
        .findByProps({
          children: 'set-request',
        })
        .props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);

    mockOpenCheckout.mockResolvedValue({
      kind: 'success',
      confirmation: CONFIRMATION,
    });

    mockConfirmAndCreateOrder.mockResolvedValue({
      order: { orderId: 'ORD-2633' },
    });

    mockListOrders.mockResolvedValue({
      orders: [],
    });

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'place-order-button',
        })
        .props.onPress();
    });

    await act(async () => {
      await flushMicrotasks();
    });

    return tree;
  }

  it('places an order whose items lack the cookingRequest key when no requests are stored', async () => {
    await placeSingleItemOrder();

    expect(mockCreateCheckoutSession).toHaveBeenCalledTimes(1);

    const items = mockCreateCheckoutSession.mock.calls[0]![0];

    expect(items).toStrictEqual([
      {
        itemId: 'breakfast-aloo-paratha',
        quantity: 1,
      },
    ]);

    for (const item of items) {
      expect(item).not.toHaveProperty('cookingRequest');
    }
  });

  it('sends the single stored request alongside the checkout', async () => {
    await placeOrderWithRequest();

    expect(mockCreateCheckoutSession).toHaveBeenCalledWith(
      [
        {
          itemId: 'breakfast-aloo-paratha',
          quantity: 1,
        },
      ],
      'tok-1',
      'less spicy, no onions',
    );
  });

  it('shows the saved request in the cart without a cooking request label', async () => {
    mockCookingRequest = 'less spicy, no onions';

    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'set-request' }).props.onPress();
    });

    const block = tree.root.findByProps({
      testID: 'cart-cooking-request',
    });

    expect(
      block.findByProps({
        children: 'less spicy, no onions',
      }),
    ).toBeDefined();

    expect(() =>
      block.findByProps({
        children: strings.orders.cookingRequestLabel,
      }),
    ).toThrow();
  });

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
