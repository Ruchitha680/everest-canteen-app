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
import { BackHandler, Platform, Text } from 'react-native';
import renderer from 'react-test-renderer';

jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({
    back: mockRouterBack,
    replace: mockRouterReplace,
    push: mockRouterPush,
    navigate: mockRouterNavigate,
    dismissTo: mockRouterDismissTo,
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
    .mockResolvedValue({ ok: false, synced: false }),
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
import { MenuDataProvider } from '../../../menu/context/MenuDataContext';
import { PaymentLockProvider } from '../../context/PaymentLockContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { CheckoutScreen } from './CheckoutScreen';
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
jest.mock('../../../payments/services/pendingPaymentStorage', () => ({
  storePendingPayment: jest.fn().mockResolvedValue(undefined),
  clearPendingPayment: jest.fn().mockResolvedValue(undefined),
  readPendingPayment: jest.fn().mockResolvedValue(null),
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

const mockListOrders = jest.mocked(listOrders);

const mockRouterBack = jest.fn();
const mockRouterReplace = jest.fn();
const mockRouterPush = jest.fn();
const mockRouterNavigate = jest.fn();
const mockRouterDismissTo = jest.fn();
const mockCanGoBack = jest.fn().mockReturnValue(true);

const mockFocusCallback: { current: (() => void) | null } = { current: null };

const mockAddEventListener = jest.fn().mockReturnValue({
  remove: jest.fn(),
});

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

function TapToAdd({ itemId }: { itemId: string }) {
  const { increment, quantities } = useCart();
  return (
    <>
      <Text
        onPress={() => {
          increment(itemId);
        }}
      >
        add
      </Text>
      <Text testID="cart-qty">{quantities[itemId] ?? 0}</Text>
    </>
  );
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
                <TapToAdd itemId="breakfast-aloo-paratha" />
                <CartStateProbe />
                <CheckoutScreen role="user" />
              </PaymentLockProvider>
            </CartProvider>
          </MenuDataProvider>
        </SessionProvider>
      </ThemeProvider>,
    );
  });
  return tree;
}

async function addOneItem(tree: renderer.ReactTestRenderer) {
  act(() => {
    tree.root.findByProps({ children: 'role' }).props.onPress();
  });
  await act(async () => {
    tree.root.findByProps({ children: 'add' }).props.onPress();
  });
}

function cartState(tree: renderer.ReactTestRenderer) {
  return tree.root.findByProps({ testID: 'cart-state' }).props
    .children as string;
}

const realAddEventListener = BackHandler.addEventListener;
const realPlatformOS = Platform.OS;

beforeEach(() => {
  mockRouterBack.mockReset();
  mockRouterReplace.mockReset();
  mockRouterPush.mockReset();
  mockRouterNavigate.mockReset();
  mockRouterDismissTo.mockReset();
  mockCanGoBack.mockReset().mockReturnValue(true);
  mockListOrders.mockReset().mockResolvedValue({ orders: [] });
  mockStoredUserOrders = null;
  mockStopUserOrders.mockClear();
  mockFocusCallback.current = null;
  mockAddEventListener.mockClear().mockReturnValue({ remove: jest.fn() });
  mockSessionUserRef.current = {
    uid: 'user-1',
    getIdToken: async () => 'tok-1',
  };
  BackHandler.addEventListener = mockAddEventListener;
  Platform.OS = 'ios';
});

afterEach(() => {
  BackHandler.addEventListener = realAddEventListener;
  Platform.OS = realPlatformOS;
});

describe('CheckoutScreen back navigation', () => {
  it('goes back in place when there is history to pop', async () => {
    mockCanGoBack.mockReturnValue(true);
    const tree = await renderCheckout();

    act(() => {
      tree.root.findByProps({ testID: 'checkout-back' }).props.onPress();
    });

    expect(mockRouterBack).toHaveBeenCalledTimes(1);
    expect(mockRouterReplace).not.toHaveBeenCalled();
    expect(mockRouterDismissTo).not.toHaveBeenCalled();
  });

  it('falls back to the menu screen when there is no history to pop', async () => {
    mockCanGoBack.mockReturnValue(false);
    const tree = await renderCheckout();

    act(() => {
      tree.root.findByProps({ testID: 'checkout-back' }).props.onPress();
    });

    expect(mockRouterReplace).toHaveBeenCalledWith('/menu?role=user');
    expect(mockRouterBack).not.toHaveBeenCalled();
    expect(mockRouterDismissTo).not.toHaveBeenCalled();
  });

  it('exposes an accessible name on the back control', async () => {
    const tree = await renderCheckout();

    const back = tree.root.findByProps({ testID: 'checkout-back' });
    expect(back.props.accessibilityRole).toBe('button');
    expect(back.props.accessibilityLabel).toBe(
      strings.common.backAccessibilityLabel,
    );
  });

  it('never mutates the cart when the back control is pressed', async () => {
    const tree = await renderCheckout();
    await addOneItem(tree);

    const before = cartState(tree);
    expect(before).toContain('breakfast-aloo-paratha');

    mockCanGoBack.mockReturnValue(true);
    act(() => {
      tree.root.findByProps({ testID: 'checkout-back' }).props.onPress();
    });

    expect(cartState(tree)).toBe(before);
    expect(tree.root.findByProps({ testID: 'cart-qty' }).props.children).toBe(
      1,
    );
  });

  it('sends the Android hardware back to the menu screen for the role', async () => {
    Platform.OS = 'android';
    const tree = await renderCheckout();
    await addOneItem(tree);

    const [, handler] = mockAddEventListener.mock.calls.find(
      ([event]) => event === 'hardwareBackPress',
    ) as [string, () => boolean];

    expect(handler()).toBe(true);
    expect(mockRouterDismissTo).toHaveBeenCalledWith({
      pathname: '/menu',
      params: { role: 'user' },
    });

    const before = cartState(tree);
    expect(before).toContain('breakfast-aloo-paratha');
  });

  it('removes the Android hardware back listener on unmount', async () => {
    Platform.OS = 'android';
    const tree = await renderCheckout();
    await addOneItem(tree);

    expect(mockAddEventListener).toHaveBeenCalledWith(
      'hardwareBackPress',
      expect.any(Function),
    );

    await act(async () => {
      tree.unmount();
    });

    const subscription = mockAddEventListener.mock.results.at(-1)?.value as
      { remove: jest.Mock } | undefined;
    expect(subscription?.remove).toHaveBeenCalled();
  });
});
