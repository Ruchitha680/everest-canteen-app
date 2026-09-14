jest.mock('../../../profile/hooks/useProfile', () => ({
  useProfile: () => ({ state: { status: 'loading' }, retry: jest.fn() }),
}));

jest.mock('../../../profile/hooks/useNotificationPreference', () => ({
  useNotificationPreference: () => ({
    enabled: true,
    setEnabled: jest.fn(),
  }),
}));

jest.mock('react-native-webview', () => ({
  WebView: 'WebView',
}));

// The real SessionProvider subscribes via the modular SDK; isolate it here
// (the provider under test stays real, only the Firebase transport fakes).
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(() => jest.fn()),
  signOut: jest.fn(),
}));

import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

let mockViewCartTab: string | undefined;
const mockPendingRazorpayOrderId: string[] = [];

jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({ push: mockRouterPush }),
  useIsFocused: () => true,
  useLocalSearchParams: () => ({ tab: mockViewCartTab }),
  useFocusEffect: (effect: () => void | (() => void)) => {
    mockFocusCallback.current = effect as () => void;
  },
}));

jest.mock('../../../cart/services/cartApi', () => ({
  addItemToCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
  getCart: jest.fn().mockResolvedValue(null),
  setItemQuantity: jest.fn().mockResolvedValue({ ok: true, synced: false }),
  removeItemFromCart: jest.fn().mockResolvedValue({ ok: true, synced: false }),
  setCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
}));

jest.mock('../../../cart/services/cartStorage', () => ({
  loadCartQuantities: jest.fn().mockResolvedValue({}),
  saveCartQuantities: jest.fn().mockResolvedValue(undefined),
  clearCartQuantities: jest.fn().mockResolvedValue(undefined),
}));

import strings from '../../../../constants/strings.json';
import {
  SessionProvider,
  useSession,
} from '../../../auth/context/SessionContext';
import { CartProvider, useCart } from '../../../cart/context/CartContext';
import { MenuDataProvider } from '../../../menu/context/MenuDataContext';
import { PaymentLockProvider } from '../../context/PaymentLockContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { OrdersScreen } from './OrdersScreen';
import {
  confirmAndCreateOrder,
  createCheckoutSession,
  resolvePaymentStatus,
} from '../../../payments/services/paymentsApi';
import { openCheckout } from '../../../payments/services/razorpayCheckout';
import { listOrders } from '../../services/ordersApi';
import { ApiError } from '../../../../services/api/apiClient';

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

jest.mock('../../../cart/hooks/useCartValidation', () => ({
  useCartValidation: () => ({
    hasUnavailableItems: false,
    hasQuantityViolations: false,
    canPlaceOrder: true,
    itemValidations: [],
  }),
}));

jest.mock('../../../cart/hooks/useHasUnavailableInCart', () => ({
  useHasUnavailableInCart: () => false,
}));

jest.mock('../../../cart/context/CartWarningContext', () => ({
  CartWarningProvider: ({ children }: { children: React.ReactNode }) =>
    children,
  useCartWarning: () => ({
    pendingRemovals: [],
    recordRemoval: jest.fn(),
    consumeRemovals: jest.fn(() => []),
  }),
}));

jest.mock('../../../toast/context/ToastContext', () => ({
  useToast: () => ({ show: jest.fn(), dismiss: jest.fn() }),
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import type { OrderSummary } from '../../types';

let mockStoredUserOrders: OrderSummary[] | null;
let mockPushUserOrders: (() => void) | undefined;
const mockStopUserOrders = jest.fn();

jest.mock('../../services/userOrdersStorage', () => ({
  USER_ORDERS_STORAGE_KEY: 'orders.user.v1',
  loadUserOrders: () => Promise.resolve(mockStoredUserOrders),
  saveUserOrders: (orders: OrderSummary[]) => {
    mockStoredUserOrders = orders;
    return Promise.resolve();
  },
  fetchAndCacheRemoteUserOrders: jest.fn().mockResolvedValue(null),
  subscribeToUserOrders: (
    handler: () => void,
    _getAuthToken: () => Promise<string | null>,
  ) => {
    mockPushUserOrders = handler;
    return mockStopUserOrders;
  },
}));

const mockCreateCheckoutSession = jest.mocked(createCheckoutSession);
const mockConfirmAndCreateOrder = jest.mocked(confirmAndCreateOrder);
const mockResolvePaymentStatus = jest.mocked(resolvePaymentStatus);
const mockOpenCheckout = jest.mocked(openCheckout);
const mockListOrders = jest.mocked(listOrders);

const SESSION = {
  razorpayOrderId: 'order_RB58MiP5SPFYyM',
  keyId: 'rzp_test_XXXXXXXXXXXX',
  amountPaise: 4000,
  currency: 'INR' as const,
  displayTotal: '₹40.00',
};

const CONFIRMATION = {
  razorpayOrderId: 'order_RB58MiP5SPFYyM',
  razorpayPaymentId: 'pay_29QQoUBi66xm2f',
  razorpaySignature: '9ef4ff',
};

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

beforeEach(() => {
  mockCreateCheckoutSession.mockReset();
  mockConfirmAndCreateOrder.mockReset();
  mockResolvePaymentStatus.mockReset();
  mockOpenCheckout.mockReset();
  mockListOrders.mockReset();
  mockStoredUserOrders = null;
  mockPushUserOrders = undefined;
  mockStopUserOrders.mockClear();
  mockSessionUserRef.current = {
    uid: 'user-1',
    getIdToken: async () => 'tok-1',
  };
  mockViewCartTab = undefined;
  mockFocusCallback.current = null;
  mockPendingRazorpayOrderId.length = 0;
  // Default: unresolved checkout resolves to "not paid" (a genuine cancellation
  // that never reached Razorpay), matching the pre-resolver cancel behavior.
  mockResolvePaymentStatus.mockResolvedValue({ paid: false });
});

const mockRouterPush = jest.fn();

// Simulates expo-router's useFocusEffect: it never runs the effect on its own
// (the real one fires on focus), it just captures the latest callback so tests
// can replay a "refocus" by invoking it. `mockViewCartTab` backs the `tab`
// search param (set by the View Cart button).
const mockFocusCallback: { current: (() => void) | null } = { current: null };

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
      tree.root.findByProps({ testID: 'orders-empty-icon' }),
    ).toBeDefined();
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
      tree.root.findByProps({ testID: 'cart-stepper-breakfast-aloo-paratha' })
        .props.quantity,
    ).toBe(2);
    expect(
      tree.root.findAllByProps({ children: '₹20' }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findByProps({
        children: `Total · ${strings.orders.itemsCountOther.replace('{count}', '2')}`,
      }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'orders-grand-total' }).props.children,
    ).toBe('₹40.00');
  });

  it('shows both fee rows as ₹0.00 while settlement is within the free window', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });
    const add = tree.root.findByProps({ children: 'add' });
    await act(async () => {
      add.props.onPress();
    });

    expect(
      tree.root.findByProps({ children: strings.orders.feeProcessingLabel }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.orders.feeSettlementLabel }),
    ).toBeDefined();
    expect(
      tree.root.findAllByProps({
        children: strings.orders.feeProcessingRateLabel,
      }),
    ).toHaveLength(0);
    expect(
      tree.root.findAllByProps({
        children: strings.orders.feeSettlementRateLabel,
      }),
    ).toHaveLength(0);
    expect(
      tree.root.findByProps({ testID: 'orders-fee-processing' }).props.children,
    ).toBe('₹0.00');
    expect(
      tree.root.findByProps({ testID: 'orders-fee-settlement' }).props.children,
    ).toBe('₹0.00');
    expect(tree.root.findByProps({ testID: 'orders-fee-rows' })).toBeDefined();
  });

  it('hides the fee rows while the cart is empty', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    expect(
      tree.root.findAllByProps({ testID: 'orders-fee-rows' }),
    ).toHaveLength(0);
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
      tree.root.findByProps({ testID: 'orders-grand-total' }).props.children,
    ).toBe('₹40.00');

    act(() => {
      tree.root
        .findByProps({ testID: `${stepperId}-decrement` })
        .props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'orders-grand-total' }).props.children,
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
        .findByProps({ testID: 'cart-remove-breakfast-aloo-paratha' })
        .props.onPress();
    });

    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'orders-grand-total' }),
    ).toThrow();
  });

  it('shows the delivered placeholder only while that tab is active', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });
    const add = tree.root.findByProps({ children: 'add' });
    await act(async () => {
      add.props.onPress();
    });

    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        children: strings.orders.deliveredEmpty,
      }),
    ).toBeDefined();
    expect(() => tree.root.findByProps({ children: 'Aloo Paratha' })).toThrow();

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-ongoing' }).props.onPress();
    });
    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();
  });

  it('forces the Ongoing tab when the View Cart tab param is present on focus', async () => {
    mockViewCartTab = 'ongoing';
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props
        .accessibilityState.selected,
    ).toBe(true);

    // Navigation via View Cart refocuses the screen with the same `tab=ongoing`
    // param; the retained Delivered selection must be discarded.
    act(() => {
      mockFocusCallback.current?.();
    });

    expect(
      tree.root.findByProps({ testID: 'status-tab-ongoing' }).props
        .accessibilityState.selected,
    ).toBe(true);
    expect(
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props
        .accessibilityState.selected,
    ).toBe(false);
  });

  it('retains the active tab on refocus without the View Cart tab param', async () => {
    mockViewCartTab = undefined;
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
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props
        .accessibilityState.selected,
    ).toBe(true);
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
        children: `Total · ${strings.orders.itemsCountOther.replace('{count}', '3')}`,
      }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'orders-grand-total' }).props.children,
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
        children: `Total · ${strings.orders.itemsCountOne.replace('{count}', '1')}`,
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

    const button = tree.root.findByProps({ testID: 'place-order-button' });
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
      expect.objectContaining({ borderRadius: 18, minHeight: 48 }),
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

    const button = tree.root.findByProps({ testID: 'place-order-button' });
    const rawCompactStyle =
      typeof button.props.style === 'function'
        ? button.props.style({ pressed: false })
        : button.props.style;
    const compactStyle = Array.isArray(rawCompactStyle)
      ? rawCompactStyle.find(Boolean)
      : rawCompactStyle;
    expect(compactStyle).toEqual(
      expect.objectContaining({ minHeight: 48, borderRadius: 18 }),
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
      tree.root.findByProps({ testID: 'place-order-button' }),
    ).toBeDefined();

    await act(async () => {
      tree.root
        .findByProps({ testID: 'cart-remove-breakfast-aloo-paratha' })
        .props.onPress();
    });

    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'place-order-button' }),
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
    );
    expect(mockOpenCheckout).toHaveBeenCalledWith(SESSION);
    expect(mockConfirmAndCreateOrder).toHaveBeenCalledWith(
      CONFIRMATION,
      'tok-1',
    );
    expect(mockListOrders).toHaveBeenCalledWith('tok-1');

    expect(
      tree.root.findByProps({ testID: 'order-card-ORD-2633' }),
    ).toBeDefined();

    expect(() =>
      tree.root.findByProps({ testID: 'orders-payment-message' }),
    ).toThrow();

    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();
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
    // Leave the order-creation promise pending so we can observe the
    // transition while it is still in flight (the state that used to flash).
    mockConfirmAndCreateOrder.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    // Full-screen loader visible.
    expect(tree.root.findByProps({ testID: 'order-processing' })).toBeDefined();

    // Cart content + Place Order button must NOT be visible during the
    // transition — the exact flash this regression guards against.
    expect(() => tree.root.findByProps({ children: 'Aloo Paratha' })).toThrow();
    expect(() =>
      tree.root.findByProps({ testID: 'place-order-button' }),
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
    // Keep Razorpay pending so the redirect overlay stays on screen.
    mockOpenCheckout.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    expect(
      tree.root.findByProps({ testID: 'payment-redirect-overlay' }),
    ).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'order-processing' }),
    ).toThrow();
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
      tree.root.findByProps({ children: strings.orders.activeEmpty }),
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
      tree.root.findByProps({ testID: 'orders-payment-message' }),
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
      tree.root.findByProps({ children: strings.payments.paymentNotCompleted }),
    ).toBeDefined();

    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();

    const button = tree.root.findByProps({ testID: 'place-order-button' });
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
      tree.root.findByProps({ testID: 'orders-payment-message' }),
    ).toThrow();
    expect(mockConfirmAndCreateOrder).not.toHaveBeenCalled();

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });
    act(() => {
      tree.root.findByProps({ testID: 'status-tab-ongoing' }).props.onPress();
    });
    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();
  });

  it('treats a rejected confirmation after payment as a single success pop-up and clears the cart', async () => {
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
    mockConfirmAndCreateOrder.mockRejectedValue(
      new Error('Invalid payment signature'),
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    // Because the payment was already collected, a confirm hiccup is shown as a
    // single success pop-up, never a scary failure and never a follow-up one.
    expect(
      tree.root.findByProps({
        children: strings.payments.paymentSuccessTitle,
      }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.payments.paymentSuccess }),
    ).toBeDefined();
    expect(mockConfirmAndCreateOrder).toHaveBeenCalledTimes(1);

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });
    act(() => {
      tree.root.findByProps({ testID: 'status-tab-ongoing' }).props.onPress();
    });
    // Cart was cleared: the empty state is shown and Aloo Paratha is gone.
    expect(() => tree.root.findByProps({ children: 'Aloo Paratha' })).toThrow();
    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();
  });

  it('makes a single best-effort confirm and treats a transient network failure as one success pop-up', async () => {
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
    // A transient network rejection must NOT trigger a retry loop: the order
    // is placed by the webhook authority, so the client fires a single
    // best-effort confirm and falls back to the one success pop-up.
    mockConfirmAndCreateOrder.mockRejectedValue(
      new ApiError(0, 'NETWORK', 'Network request failed'),
    );

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockConfirmAndCreateOrder).toHaveBeenCalledTimes(1);
    expect(
      tree.root.findByProps({
        children: strings.payments.paymentSuccessTitle,
      }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.payments.paymentSuccess }),
    ).toBeDefined();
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

    // The UPI sheet dismissed without a success or failure; the server asked
    // Razorpay and confirmed no money moved, so the user can safely retry.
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
    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();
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
      tree.root.findByProps({ children: strings.payments.paymentSuccess }),
    ).toBeDefined();

    // A real payment on an unresolved checkout must not leave the items in the
    // cart, otherwise re-tapping Place Order would charge the user twice.
    expect(() => tree.root.findByProps({ children: 'Aloo Paratha' })).toThrow();
    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();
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
      // The server is unreachable on the initial reconciliation attempt…
      mockResolvePaymentStatus.mockRejectedValueOnce(
        new ApiError(0, 'NETWORK', 'Network request failed'),
      );
      // …but the follow-up poll reaches it and confirms the order was created.
      mockResolvePaymentStatus.mockResolvedValue({ paid: true });

      await act(async () => {
        await tree!.root
          .findByProps({ testID: 'place-order-button' })
          .props.onPress();
      });

      // A close without a verified charge shows the not-completed failure
      // pop-up immediately — never a false success.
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

      // Advance past the initial 2.5s poll delay.
      await act(async () => {
        jest.advanceTimersByTime(2500);
      });

      // The poll reconciled with Razorpay → the order exists. Reconciliation
      // must never push a second pop-up: the SAME failure pop-up stays put.
      expect(mockResolvePaymentStatus).toHaveBeenCalledTimes(2);
      expect(
        tree!.root.findByProps({
          children: strings.payments.paymentNotCompletedTitle,
        }),
      ).toBeDefined();
      // A real payment must clear the cart so re-tapping Place Order cannot
      // double-charge the customer.
      expect(() =>
        tree!.root.findByProps({ children: 'Aloo Paratha' }),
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
    // Simulate the marker left behind by a dropped UPI redirect that reloaded
    // the page before the confirm step could run.
    mockPendingRazorpayOrderId.push(SESSION.razorpayOrderId);
    mockResolvePaymentStatus.mockResolvedValue({ paid: true });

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

    // Recover it: the pending payment is resolved from the remembered marker,
    // producing the same success state as a live checkout.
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

    // Reopening the app on top of Slack/WhatsApp: the payment resolved as paid
    // but the user already dismissed/cancelled the checkout. Recover the order
    // and clear the cart WITHOUT re-showing the success pop-up.
    mockPendingRazorpayOrderId.push(SESSION.razorpayOrderId);
    mockResolvePaymentStatus.mockResolvedValue({ paid: true });

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockResolvePaymentStatus).toHaveBeenCalledWith(
      SESSION.razorpayOrderId,
      'tok-1',
    );
    // Order recovered + cart cleared silently…
    expect(() => tree.root.findByProps({ children: 'Aloo Paratha' })).toThrow();
    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();
    expect(mockPendingRazorpayOrderId).toHaveLength(0);
    // …and NO success pop-up is shown.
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
    // Mount + post-role-assignment reconnect both fetch; count from here on.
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
      tree.root.findByProps({ testID: 'orders-delivered-heading' }).props
        .children,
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
      tree.root.findByProps({ testID: 'order-card-ORD-5555' }),
    ).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'order-card-ORD-4444' }),
    ).toThrow();
  });

  it('shows only Confirmed orders on the Ongoing tab', async () => {
    const tree = await renderWithHistory([CONFIRMED_ORDER, DONE_EARLIER]);

    expect(
      tree.root.findByProps({ testID: 'order-card-ORD-1111' }),
    ).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'order-card-ORD-2222' }),
    ).toThrow();
  });

  it('flips a card to Delivered from a subscription push without a refetch', async () => {
    const tree = await renderWithHistory([CONFIRMED_ORDER]);

    await act(async () => {
      mockStoredUserOrders = [{ ...CONFIRMED_ORDER, status: 'Done' }];
      mockPushUserOrders?.();
      await flushMicrotasks();
    });

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    expect(
      tree.root.findByProps({ testID: 'order-card-ORD-1111' }),
    ).toBeDefined();

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-ongoing' }).props.onPress();
    });
    expect(() =>
      tree.root.findByProps({ testID: 'order-card-ORD-1111' }),
    ).toThrow();

    // The flip came from the shared channel, not an authenticated refetch.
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

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    const popup = tree.root.findByProps({ testID: 'payment-result-popup' });
    expect(
      tree.root.findByProps({ children: strings.payments.paymentSuccessTitle }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.payments.paymentSuccess }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'payment-result-icon' }).props.name,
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
    mockOpenCheckout.mockResolvedValue({ kind: 'cancelled' });
    mockResolvePaymentStatus.mockResolvedValue({ paid: false });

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
      tree.root.findByProps({ children: strings.payments.paymentCancelled }),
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
    mockOpenCheckout.mockResolvedValue({ kind: 'cancelled' });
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
      tree.root.findByProps({ children: strings.payments.paymentCancelled }),
    ).toBeDefined();
    // The cart stays intact so the customer can retry.
    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();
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
    mockOpenCheckout.mockResolvedValue({ kind: 'cancelled' });
    mockResolvePaymentStatus.mockResolvedValue({ paid: true });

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
    expect(() => tree.root.findByProps({ children: 'Aloo Paratha' })).toThrow();
    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();
  });
});
