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

jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(() => jest.fn()),
  signOut: jest.fn(),
}));

import { act } from 'react';
import { Platform, Text } from 'react-native';
import renderer from 'react-test-renderer';

const mockPendingRazorpayOrderId: string[] = [];

jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({
    back: mockRouterBack,
    replace: mockRouterReplace,
    push: mockRouterPush,
    canGoBack: mockCanGoBack,
  }),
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
  subscribeToCartStorage: jest.fn(() => jest.fn()),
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
import { CartProvider, useCart } from '../../../cart/context/CartContext';
import {
  MenuDataProvider,
  STATUS_SAVE_LATENCY_MS,
  useMenuData,
} from '../../../menu/context/MenuDataContext';
import { PaymentLockProvider } from '../../context/PaymentLockContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { CheckoutScreen } from './CheckoutScreen';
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
  useToast: () => ({
    show: jest.fn(),
    dismiss: jest.fn(),
    isActive: () => false,
  }),
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import type { OrderSummary } from '../../types';

let mockStoredUserOrders: OrderSummary[] | null;
let mockPushUserOrders: (() => void) | undefined;
let mockCookingRequest = '';
const mockStopUserOrders = jest.fn();

jest.mock('../../services/userOrdersStorage', () => ({
  USER_ORDERS_STORAGE_KEY: 'orders.user.v1',
  loadUserOrders: () => Promise.resolve(mockStoredUserOrders),
  saveUserOrders: (orders: OrderSummary[]) => {
    mockStoredUserOrders = orders;
    return Promise.resolve();
  },
  optimisticallySetUserOrderStatus: jest.fn().mockResolvedValue(undefined),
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

const PAID_ORDER: OrderSummary = {
  orderId: 'ORD-PAID',
  uid: 'user-1',
  status: 'Confirmed',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [],
  amountPaise: 4000,
  currency: 'INR',
  razorpayOrderId: SESSION.razorpayOrderId,
};

function successRedirectUrl(amount = SESSION.displayTotal): string {
  return `/orders?role=user&paymentSuccess=true&paymentAmount=${encodeURIComponent(amount)}`;
}

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

beforeEach(() => {
  mockRouterReplace.mockClear();
  mockRouterPush.mockClear();
  mockCreateCheckoutSession.mockReset();
  mockConfirmAndCreateOrder.mockReset();
  mockResolvePaymentStatus.mockReset();
  mockOpenCheckout.mockReset();
  mockListOrders.mockReset();
  mockStoredUserOrders = null;
  mockPushUserOrders = undefined;
  mockCookingRequest = '';
  mockStopUserOrders.mockClear();
  mockSessionUserRef.current = {
    uid: 'user-1',
    getIdToken: async () => 'tok-1',
  };
  mockFocusCallback.current = null;
  mockPendingRazorpayOrderId.length = 0;

  mockResolvePaymentStatus.mockResolvedValue({ paid: false });
});

const mockRouterBack = jest.fn();
const mockRouterReplace = jest.fn();
const mockRouterPush = jest.fn();
const mockCanGoBack = jest.fn().mockReturnValue(true);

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

function PauseCanteen() {
  const { toggleStatus } = useMenuData();
  return <Text onPress={toggleStatus}>pause</Text>;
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

async function renderCheckout(isCompact = false) {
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
                <PauseCanteen />
                <SetCookingRequest value={mockCookingRequest} />
                <CheckoutScreen role="user" isCompact={isCompact} />
              </PaymentLockProvider>
            </CartProvider>
          </MenuDataProvider>
        </SessionProvider>
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('CheckoutScreen', () => {
  it('shows a cart icon and the empty message while the cart is empty', async () => {
    const tree = await renderCheckout();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    expect(
      tree.root.findByProps({ children: strings.checkout.title }),
    ).toBeDefined();
    expect(tree.root.findByProps({ testID: 'checkout-empty' })).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'checkout-empty-icon' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.checkout.empty }),
    ).toBeDefined();
  });

  it('lists items with a stepper and the sticky checkout total', async () => {
    const tree = await renderCheckout();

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
      tree.root.findByProps({ children: strings.checkout.title }),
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
      tree.root.findByProps({ testID: 'place-order-amount' }).props.children,
    ).toBe('₹40');
  });

  it('updates the sticky total from the stepper and removes at minimum quantity', async () => {
    const tree = await renderCheckout();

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
      tree.root.findByProps({ testID: 'place-order-amount' }).props.children,
    ).toBe('₹40');

    act(() => {
      tree.root
        .findByProps({ testID: `${stepperId}-decrement` })
        .props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'place-order-amount' }).props.children,
    ).toBe('₹20');

    act(() => {
      tree.root
        .findByProps({ testID: `${stepperId}-decrement` })
        .props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'checkout-empty' })).toBeDefined();
  });

  it('removes an item instantly through its cross button', async () => {
    const tree = await renderCheckout();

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

    expect(tree.root.findByProps({ testID: 'checkout-empty' })).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'place-order-amount' }),
    ).toThrow();
  });

  it('sums quantities across products for the sticky total', async () => {
    const tree = await renderCheckout();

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
      tree.root.findByProps({ testID: 'place-order-amount' }).props.children,
    ).toBe('₹55');
  });

  it('does not render a separate in-page total summary', async () => {
    const tree = await renderCheckout();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(() =>
      tree.root.findByProps({ testID: 'orders-total-count' }),
    ).toThrow();
    expect(() =>
      tree.root.findByProps({ testID: 'orders-grand-total' }),
    ).toThrow();
    expect(
      tree.root.findByProps({ testID: 'place-order-amount' }).props.children,
    ).toBe('₹20');
  });

  it('renders a place order button whose amount matches the cart total', async () => {
    const tree = await renderCheckout();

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
      expect.objectContaining({ borderRadius: 18, height: 64, minHeight: 64 }),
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
        children: '₹35',
      }),
    ).toBeDefined();
  });

  it('sizes the place order button for compact screens', async () => {
    const tree = await renderCheckout(true);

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
      expect.objectContaining({ height: 64, minHeight: 64, borderRadius: 18 }),
    );
  });

  it('offers no place order action while the cart is empty', async () => {
    const tree = await renderCheckout();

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

    expect(tree.root.findByProps({ testID: 'checkout-empty' })).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'place-order-button' }),
    ).toThrow();
  });

  it('blocks Place Order and explains why while the canteen is paused', async () => {
    const tree = await renderCheckout();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'place-order-button' }).props.disabled,
    ).toBe(false);

    await act(async () => {
      tree.root.findByProps({ children: 'pause' }).props.onPress();
      await new Promise((resolve) => {
        setTimeout(resolve, STATUS_SAVE_LATENCY_MS + 20);
      });
    });

    expect(
      tree.root.findByProps({ testID: 'checkout-paused-message' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.checkout.pausedTitle }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.checkout.pausedBody }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'place-order-button' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'place-order-button' }).props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.root.findByProps({ children: 'pause' }).props.onPress();
      await new Promise((resolve) => {
        setTimeout(resolve, STATUS_SAVE_LATENCY_MS + 20);
      });
    });
    expect(
      tree.root.findByProps({ testID: 'place-order-button' }).props.disabled,
    ).toBe(false);
  });

  it('places an order: session, sheet, confirmation and cart reset', async () => {
    const tree = await renderCheckout();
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
      expect.objectContaining({ onDismiss: expect.any(Function) }),
    );
    expect(mockConfirmAndCreateOrder).toHaveBeenCalledWith(
      CONFIRMATION,
      'tok-1',
    );
    expect(mockListOrders).toHaveBeenCalledWith('tok-1');

    expect(mockRouterReplace).toHaveBeenCalledWith(successRedirectUrl());
    expect(() =>
      tree.root.findByProps({ testID: 'payment-result-popup' }),
    ).toThrow();

    expect(() =>
      tree.root.findByProps({ testID: 'orders-payment-message' }),
    ).toThrow();

    expect(tree.root.findByProps({ testID: 'checkout-empty' })).toBeDefined();
  });

  it('shows the loader immediately after payment succeeds so the cart never flashes back', async () => {
    const tree = await renderCheckout();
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

    expect(tree.root.findByProps({ testID: 'order-processing' })).toBeDefined();

    expect(() => tree.root.findByProps({ children: 'Aloo Paratha' })).toThrow();
    expect(() =>
      tree.root.findByProps({ testID: 'place-order-button' }),
    ).toThrow();
  });

  it('keeps the loader until Razorpay opens, then shows checkout behind it on web', async () => {
    const originalOS = Platform.OS;
    Platform.OS = 'web';
    const tree = await renderCheckout();
    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });
    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);

    let onRazorpayOpen: (() => void) | undefined;
    mockOpenCheckout.mockImplementation((_session, options) => {
      onRazorpayOpen = options?.onOpen;
      return new Promise(() => {});
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    expect(
      tree.root.findByProps({ testID: 'payment-redirect-overlay' }),
    ).toBeDefined();
    expect(() => tree.root.findByProps({ testID: 'checkout-shell' })).toThrow();

    await act(async () => {
      onRazorpayOpen?.();
    });

    expect(tree.root.findByProps({ testID: 'checkout-shell' })).toBeDefined();
    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'place-order-button' }),
    ).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'payment-redirect-overlay' }),
    ).toThrow();
    expect(() =>
      tree.root.findByProps({ testID: 'order-processing' }),
    ).toThrow();
    Platform.OS = originalOS;
  });

  it('shows the cancellation message as soon as Razorpay is dismissed', async () => {
    const tree = await renderCheckout();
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
    const tree = await renderCheckout();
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

  it('asks for a real sign-in instead of attempting payment without a session', async () => {
    const tree = await renderCheckout();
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
    const tree = await renderCheckout();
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
        children: strings.payments.paymentFailedTitle,
      }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.payments.paymentFailed }),
    ).toBeDefined();

    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();

    const button = tree.root.findByProps({ testID: 'place-order-button' });
    expect(button.props.accessibilityState.disabled).toBe(false);
  });

  it('stays silent and keeps the cart when the provider reports a failed payment', async () => {
    const tree = await renderCheckout();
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

    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();
  });

  it('does not claim success when order confirmation is rejected and the order is not confirmed', async () => {
    let tree!: renderer.ReactTestRenderer;
    try {
      tree = await renderCheckout();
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
        tree.root.findByProps({ children: strings.payments.paymentSuccess }),
      ).toThrow();
    } finally {
      if (tree) {
        act(() => {
          tree.unmount();
        });
      }
    }
  });

  it('redirects with success only after the order appears in the UI list', async () => {
    let tree!: renderer.ReactTestRenderer;
    try {
      tree = await renderCheckout();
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

      expect(mockRouterReplace).not.toHaveBeenCalled();

      await act(async () => {
        mockStoredUserOrders = [PAID_ORDER];
        mockPushUserOrders?.();
        await flushMicrotasks();
      });

      expect(mockRouterReplace).toHaveBeenCalledWith(successRedirectUrl());
      expect(() =>
        tree.root.findByProps({
          children: strings.payments.paymentSuccessTitle,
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

  it('treats an unconfirmed (dismissed) checkout that Razorpay never paid as retryable and keeps the cart', async () => {
    const tree = await renderCheckout();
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
        children: strings.payments.paymentFailedTitle,
      }),
    ).toBeDefined();
    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();
  });

  it('redirects with payment success and clears the cart when Razorpay confirms a dismissed checkout', async () => {
    const tree = await renderCheckout();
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
    expect(mockRouterReplace).toHaveBeenCalledWith(successRedirectUrl());
    expect(() =>
      tree.root.findByProps({
        children: strings.payments.paymentSuccessTitle,
      }),
    ).toThrow();

    expect(() => tree.root.findByProps({ children: 'Aloo Paratha' })).toThrow();
    expect(tree.root.findByProps({ testID: 'checkout-empty' })).toBeDefined();
  });

  it('keeps reconciling a dropped checkout while showing the failure pop-up until the order is created', async () => {
    jest.useFakeTimers();
    let tree: renderer.ReactTestRenderer | null = null;
    try {
      tree = await renderCheckout();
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
          children: strings.payments.paymentFailedTitle,
        }),
      ).toBeDefined();
      expect(
        tree!.root.findByProps({
          children: strings.payments.paymentFailed,
        }),
      ).toBeDefined();

      await act(async () => {
        jest.advanceTimersByTime(2500);
      });

      expect(mockResolvePaymentStatus).toHaveBeenCalledTimes(2);
      expect(
        tree!.root.findByProps({
          children: strings.payments.paymentFailedTitle,
        }),
      ).toBeDefined();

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

  it('reconciles a remembered payment on mount and redirects with success', async () => {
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
                  <CheckoutScreen role="user" isCompact={false} />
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
    expect(mockRouterReplace).toHaveBeenCalledWith(successRedirectUrl('₹0'));
    expect(() =>
      tree.root.findByProps({
        children: strings.payments.paymentSuccessTitle,
      }),
    ).toThrow();
    expect(mockPendingRazorpayOrderId).toHaveLength(0);
  });

  it('rechecks a remembered payment when the tab returns', async () => {
    const tree = await renderCheckout();
    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });
    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockPendingRazorpayOrderId.push(SESSION.razorpayOrderId);
    mockResolvePaymentStatus.mockResolvedValue({ paid: true });
    mockListOrders.mockResolvedValue({ orders: [PAID_ORDER] });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });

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
    expect(mockRouterReplace).toHaveBeenCalledWith(successRedirectUrl());
    expect(() =>
      tree.root.findByProps({
        children: strings.payments.paymentSuccessTitle,
      }),
    ).toThrow();
    expect(mockPendingRazorpayOrderId).toHaveLength(0);
  });
});

describe('CheckoutScreen live status sync (009 US3)', () => {
  it('redirects with success after the order is confirmed', async () => {
    const tree = await renderCheckout();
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

    expect(mockRouterReplace).toHaveBeenCalledWith(successRedirectUrl());
    expect(() =>
      tree.root.findByProps({ testID: 'payment-result-popup' }),
    ).toThrow();
    expect(() =>
      tree.root.findByProps({ children: strings.payments.paymentSuccessTitle }),
    ).toThrow();
  });

  it('shows an error pop-up when the checkout is cancelled and Razorpay never paid', async () => {
    const tree = await renderCheckout();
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
        children: strings.payments.paymentFailedTitle,
      }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.payments.paymentFailed }),
    ).toBeDefined();
    expect(mockConfirmAndCreateOrder).not.toHaveBeenCalled();
  });

  it('shows the payment-failed pop-up when a cancelled checkout cannot be verified', async () => {
    const tree = await renderCheckout();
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
        children: strings.payments.paymentFailedTitle,
      }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.payments.paymentFailed }),
    ).toBeDefined();

    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();
  });

  it('redirects with payment success when a dismissed native sheet actually paid', async () => {
    const tree = await renderCheckout();
    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });
    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockCreateCheckoutSession.mockResolvedValue(SESSION);
    mockOpenCheckout.mockResolvedValue({ kind: 'cancelled' });
    mockResolvePaymentStatus.mockResolvedValue({ paid: true });
    mockListOrders.mockResolvedValue({ orders: [PAID_ORDER] });

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    expect(mockConfirmAndCreateOrder).not.toHaveBeenCalled();
    expect(mockRouterReplace).toHaveBeenCalledWith(successRedirectUrl());
    expect(() =>
      tree.root.findByProps({
        children: strings.payments.paymentSuccessTitle,
      }),
    ).toThrow();
    expect(() => tree.root.findByProps({ children: 'Aloo Paratha' })).toThrow();
    expect(tree.root.findByProps({ testID: 'checkout-empty' })).toBeDefined();
  });
});

describe('CheckoutScreen cooking requests (016 US3/US4)', () => {
  async function placeSingleItemOrder() {
    const tree = await renderCheckout();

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

    const tree = await renderCheckout();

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

    const tree = await renderCheckout();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    await act(async () => {
      tree.root.findByProps({ children: 'set-request' }).props.onPress();
    });

    const actionRow = tree.root.findByProps({ testID: 'cart-action-row' });
    expect(
      actionRow.findByProps({ testID: 'checkout-add-more-items' }),
    ).toBeDefined();
    expect(
      actionRow.findByProps({ testID: 'cart-edit-note-action' }),
    ).toBeDefined();
    expect(
      actionRow.findByProps({ children: strings.orders.editNoteAction }),
    ).toBeDefined();
    expect(
      actionRow.findAllByProps({ testID: 'cart-cooking-request' }),
    ).toHaveLength(0);

    const block = tree.root.findByProps({
      testID: 'cart-cooking-request',
    });

    expect(
      block.findByProps({
        children: strings.orders.noteToKitchenHeading,
      }),
    ).toBeDefined();
    expect(
      block.findByProps({
        children: 'less spicy, no onions',
      }),
    ).toBeDefined();
    expect(
      block.findByProps({
        children: strings.orders.editNoteAction,
      }),
    ).toBeDefined();

    expect(() =>
      block.findByProps({
        children: strings.orders.cookingRequestLabel,
      }),
    ).toThrow();
  });

  it('shows the exact convenience fee message when items are in the cart', async () => {
    const tree = await renderCheckout();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    await act(async () => {
      await tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(
      tree.root.findByProps({ testID: 'cart-edit-note-action' }).findByProps({
        children: strings.checkout.addNote,
      }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({
        children: strings.orders.feeDisclaimer,
      }),
    ).toBeDefined();
  });
});
