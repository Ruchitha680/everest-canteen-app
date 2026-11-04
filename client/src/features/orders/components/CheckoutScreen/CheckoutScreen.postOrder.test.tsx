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
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

const mockRouterBack = jest.fn();
const mockRouterReplace = jest.fn();
const mockRouterPush = jest.fn();
const mockRouterNavigate = jest.fn();
const mockCanGoBack = jest.fn().mockReturnValue(true);

jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({
    back: mockRouterBack,
    replace: mockRouterReplace,
    push: mockRouterPush,
    navigate: mockRouterNavigate,
    dismissTo: jest.fn(),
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
import { MenuDataProvider } from '../../../menu/context/MenuDataContext';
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
import type { OrderSummary } from '../../types';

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
const mockPendingRazorpayOrderId: string[] = [];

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

let mockStoredUserOrders: OrderSummary[] | null;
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
  subscribeToUserOrders: () => mockStopUserOrders,
}));

const mockCreateCheckoutSession = jest.mocked(createCheckoutSession);
const mockConfirmAndCreateOrder = jest.mocked(confirmAndCreateOrder);
const mockResolvePaymentStatus = jest.mocked(resolvePaymentStatus);
const mockOpenCheckout = jest.mocked(openCheckout);
const mockListOrders = jest.mocked(listOrders);

const mockFocusCallback: { current: (() => void) | null } = { current: null };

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

const CONFIRMED_ORDER: OrderSummary = {
  orderId: 'ORD-2633',
  uid: 'user-1',
  status: 'Confirmed',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [],
  amountPaise: 4000,
  currency: 'INR',
  razorpayOrderId: SESSION.razorpayOrderId,
};

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

async function flushUntil(predicate: () => boolean, turns = 50) {
  for (let turn = 0; turn < turns; turn += 1) {
    await act(async () => {
      await flushMicrotasks();
    });
    if (predicate()) {
      return;
    }
  }
}

function tryFind(
  tree: renderer.ReactTestRenderer,
  props: Record<string, unknown>,
): boolean {
  try {
    tree.root.findByProps(props);
    return true;
  } catch {
    return false;
  }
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

function CartItemAdder({ itemId }: { itemId: string }) {
  const { increment } = useCart();
  return <Text onPress={() => increment(itemId)}>{`add-${itemId}`}</Text>;
}

function CartStateProbe() {
  const { quantities } = useCart();
  return <Text testID="cart-state">{JSON.stringify(quantities)}</Text>;
}

async function renderCheckout() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <SessionProvider>
          <MenuDataProvider>
            <CartProvider>
              <PaymentLockProvider>
                <SessionRoleSetter />
                <CartStateProbe />
                <CartItemAdder itemId="breakfast-aloo-paratha" />
                <CheckoutScreen role="user" />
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
  const add = tree.root.findByProps({
    children: 'add-breakfast-aloo-paratha',
  });
  await act(async () => {
    add.props.onPress();
    add.props.onPress();
  });
  return tree;
}

beforeEach(() => {
  mockRouterBack.mockReset();
  mockRouterReplace.mockReset();
  mockRouterPush.mockReset();
  mockRouterNavigate.mockReset();
  mockCanGoBack.mockReset().mockReturnValue(true);
  mockCreateCheckoutSession.mockReset();
  mockConfirmAndCreateOrder.mockReset();
  mockResolvePaymentStatus.mockReset();
  mockOpenCheckout.mockReset();
  mockListOrders.mockReset();
  mockStoredUserOrders = null;
  mockStopUserOrders.mockClear();
  mockFocusCallback.current = null;
  mockSessionUserRef.current = {
    uid: 'user-1',
    getIdToken: async () => 'tok-1',
  };
  mockResolvePaymentStatus.mockResolvedValue({ paid: false });
  mockPendingRazorpayOrderId.length = 0;
});

describe('CheckoutScreen post-order navigation', () => {
  it('shows the success popup first and only replaces to orders once it is dismissed', async () => {
    mockCreateCheckoutSession.mockResolvedValue(SESSION);
    mockOpenCheckout.mockResolvedValue({
      kind: 'success',
      confirmation: CONFIRMATION,
    });
    mockConfirmAndCreateOrder.mockResolvedValue({
      order: { orderId: 'ORD-2633' },
    });
    mockListOrders.mockResolvedValue({ orders: [CONFIRMED_ORDER] });

    const tree = await renderCheckout();

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });
    await flushUntil(() => tryFind(tree, { testID: 'payment-result-popup' }));

    expect(mockRouterReplace).not.toHaveBeenCalled();
    expect(mockRouterPush).not.toHaveBeenCalled();

    await act(async () => {
      tree.root
        .findByProps({ testID: 'payment-result-overlay' })
        .props.onPress();
    });

    expect(mockRouterReplace).toHaveBeenCalledTimes(1);
    expect(mockRouterReplace).toHaveBeenCalledWith('/orders?role=user');
    expect(mockRouterPush).not.toHaveBeenCalled();
  });

  it('keeps the success popup on screen instead of navigating the moment it appears', async () => {
    mockCreateCheckoutSession.mockResolvedValue(SESSION);
    mockOpenCheckout.mockResolvedValue({
      kind: 'success',
      confirmation: CONFIRMATION,
    });
    mockConfirmAndCreateOrder.mockResolvedValue({
      order: { orderId: 'ORD-2633' },
    });
    mockListOrders.mockResolvedValue({ orders: [CONFIRMED_ORDER] });

    const tree = await renderCheckout();

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });
    await flushUntil(() => tryFind(tree, { testID: 'payment-result-popup' }));

    expect(
      tree.root.findByProps({ children: strings.payments.paymentSuccessTitle }),
    ).toBeDefined();

    await flushUntil(() => false, 10);
    expect(mockRouterReplace).not.toHaveBeenCalled();
  });

  it('empties the cart so Back can never return to a stale checkout', async () => {
    mockCreateCheckoutSession.mockResolvedValue(SESSION);
    mockOpenCheckout.mockResolvedValue({
      kind: 'success',
      confirmation: CONFIRMATION,
    });
    mockConfirmAndCreateOrder.mockResolvedValue({
      order: { orderId: 'ORD-2633' },
    });
    mockListOrders.mockResolvedValue({ orders: [CONFIRMED_ORDER] });

    const tree = await renderCheckout();
    const before = tree.root.findByProps({ testID: 'cart-state' }).props
      .children as string;
    expect(before).toContain('breakfast-aloo-paratha');

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });
    await flushUntil(() => tryFind(tree, { testID: 'payment-result-popup' }));

    expect(tree.root.findByProps({ testID: 'cart-state' }).props.children).toBe(
      '{}',
    );
  });

  it('waits for acknowledgement on the reconciliation path too, then replaces', async () => {
    mockPendingRazorpayOrderId.push(SESSION.razorpayOrderId);
    mockResolvePaymentStatus.mockResolvedValue({ paid: true });
    mockListOrders.mockResolvedValue({ orders: [CONFIRMED_ORDER] });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <SessionProvider>
            <MenuDataProvider>
              <CartProvider>
                <PaymentLockProvider>
                  <SessionRoleSetter />
                  <CartStateProbe />
                  <CartItemAdder itemId="breakfast-aloo-paratha" />
                  <CheckoutScreen role="user" />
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
    await flushUntil(() => tryFind(tree, { testID: 'payment-result-popup' }));

    expect(mockResolvePaymentStatus).toHaveBeenCalledWith(
      SESSION.razorpayOrderId,
      'tok-1',
    );
    expect(mockRouterReplace).not.toHaveBeenCalled();

    await act(async () => {
      tree.root
        .findByProps({ testID: 'payment-result-overlay' })
        .props.onPress();
    });

    expect(mockRouterReplace).toHaveBeenCalledTimes(1);
    expect(mockRouterReplace).toHaveBeenCalledWith('/orders?role=user');
    expect(mockRouterPush).not.toHaveBeenCalled();
  });

  it('never navigates when a payment error popup is dismissed', async () => {
    mockCreateCheckoutSession.mockRejectedValue(new Error('boom'));

    const tree = await renderCheckout();

    await act(async () => {
      tree.root.findByProps({ testID: 'place-order-button' }).props.onPress();
    });
    await flushUntil(() => tryFind(tree, { testID: 'payment-result-popup' }));

    expect(
      tree.root.findByProps({
        children: strings.payments.paymentFailedTitle,
      }),
    ).toBeDefined();
    expect(mockRouterReplace).not.toHaveBeenCalled();

    await act(async () => {
      tree.root
        .findByProps({ testID: 'payment-result-popup-secondary-action' })
        .props.onPress();
    });

    expect(() =>
      tree.root.findByProps({ testID: 'payment-result-popup' }),
    ).toThrow();
    expect(mockRouterReplace).not.toHaveBeenCalled();
    expect(mockRouterPush).not.toHaveBeenCalled();
  });
});
