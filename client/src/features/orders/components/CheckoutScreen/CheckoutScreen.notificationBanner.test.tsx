jest.mock('../../../profile/hooks/useProfile', () => ({
  useProfile: () => ({ state: { status: 'loading' }, retry: jest.fn() }),
}));

let mockNotificationsEnabled = true;
let mockNotificationsOptedOut = false;
const mockSetNotificationsEnabled = jest.fn().mockResolvedValue(undefined);

jest.mock('../../../profile/hooks/useNotificationPreference', () => ({
  useNotificationPreference: () => ({
    enabled: mockNotificationsEnabled,
    optedOut: mockNotificationsOptedOut,
    setEnabled: mockSetNotificationsEnabled,
  }),
}));

jest.mock('react-native-webview', () => ({
  WebView: 'WebView',
}));

jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(() => jest.fn()),
  signOut: jest.fn(),
}));

jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({ push: jest.fn() }),
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));

jest.mock('../../../cart/services/cartStorage', () => ({
  subscribeToCartStorage: jest.fn(() => jest.fn()),
  loadCartQuantities: jest.fn().mockResolvedValue({}),
  saveCartQuantities: jest.fn().mockResolvedValue(undefined),
  clearCartQuantities: jest.fn().mockResolvedValue(undefined),
  loadCookingRequest: jest.fn().mockResolvedValue(''),
  saveCookingRequest: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../../cart/services/cartApi', () => ({
  addItemToCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
  getCart: jest.fn().mockResolvedValue(null),
  removeCartItemLocally: jest
    .fn()
    .mockResolvedValue({ ok: true, synced: false }),
  setCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
}));

jest.mock('../../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({
    currentUser: { uid: 'user-1', getIdToken: async () => 'tok-1' },
  }),
  getFirebaseFirestore: () => ({}),
}));

jest.mock('../../../auth/services/sessionService', () => ({
  updateSessionFcmToken: jest.fn(() => Promise.resolve()),
}));

jest.mock('../../../payments/services/paymentsApi', () => ({
  createCheckoutSession: jest.fn(),
  confirmAndCreateOrder: jest.fn(),
  resolvePaymentStatus: jest.fn(),
}));

jest.mock('../../../payments/services/pendingPaymentStorage', () => ({
  storePendingPayment: jest.fn(() => Promise.resolve()),
  clearPendingPayment: jest.fn(() => Promise.resolve()),
  readPendingPayment: jest.fn(() => Promise.resolve(null)),
}));

jest.mock('../../../payments/services/razorpayCheckout', () => ({
  openCheckout: jest.fn(),
  isNativeRazorpayAvailable: jest.fn(() => false),
}));

jest.mock('../../services/ordersApi', () => ({
  listOrders: jest.fn(),
}));

import type { OrderSummary } from '../../types';

let mockStoredUserOrders: OrderSummary[] | null = null;
let mockPushUserOrders: (() => void) | undefined;

jest.mock('../../services/userOrdersStorage', () => ({
  USER_ORDERS_STORAGE_KEY: 'orders.user.v1',
  loadUserOrders: () => Promise.resolve(mockStoredUserOrders),
  saveUserOrders: () => Promise.resolve(),
  optimisticallySetUserOrderStatus: jest.fn().mockResolvedValue(undefined),
  fetchAndCacheRemoteUserOrders: jest.fn().mockResolvedValue(null),
  subscribeToUserOrders: (handler: () => void) => {
    mockPushUserOrders = handler;
    return jest.fn();
  },
}));

const mockUseCartValidation = jest.fn();
jest.mock('../../../cart/hooks/useCartValidation', () => ({
  useCartValidation: () => mockUseCartValidation(),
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

const MAGGIE_ITEM = {
  id: 'item-1',
  name: 'Maggie',
  price: 40,
  imageUrl: null,
  isAvailable: true,
  minQuantity: null,
  categoryId: 'cat-1',
  description: '',
};

jest.mock('../../../menu/context/MenuDataContext', () => ({
  MenuDataProvider: ({ children }: { children: React.ReactNode }) => children,
  useMenuData: () => ({
    items: [MAGGIE_ITEM],
    categories: [],
    status: 'open',
    isMenuReady: true,
    isSavingStatus: false,
    toggleStatus: jest.fn(),
    toggleItemAvailability: jest.fn(),
    saveItem: jest.fn(),
    deleteItem: jest.fn(),
  }),
}));

import { act } from 'react';
import { StyleSheet, Text } from 'react-native';
import renderer from 'react-test-renderer';

import {
  SessionProvider,
  useSession,
} from '../../../auth/context/SessionContext';
import { CartProvider, useCart } from '../../../cart/context/CartContext';
import { PaymentLockProvider } from '../../context/PaymentLockContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { CheckoutScreen } from './CheckoutScreen';

const CONFIRMED_ORDER: OrderSummary = {
  orderId: 'ORD-1111',
  uid: 'user-1',
  status: 'Confirmed',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [],
  amountPaise: 2000,
  currency: 'INR',
};

const BANNER_TEST_ID = 'checkout-notification-banner';

function SessionRoleSetter() {
  const session = useSession();
  return <Text onPress={() => session.setRole('user')}>role</Text>;
}

function CartItemAdder() {
  const { increment } = useCart();
  return <Text onPress={() => increment('item-1')}>add</Text>;
}

async function renderCheckoutScreen() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <SessionProvider>
          <CartProvider>
            <PaymentLockProvider>
              <CheckoutScreen role="user" />
              <SessionRoleSetter />
              <CartItemAdder />
            </PaymentLockProvider>
          </CartProvider>
        </SessionProvider>
      </ThemeProvider>,
    );
  });
  await act(async () => {
    tree.root.findByProps({ children: 'role' }).props.onPress();
  });
  return tree;
}

function bannerCount(tree: renderer.ReactTestRenderer): number {
  return tree.root
    .findAllByProps({ testID: BANNER_TEST_ID })
    .filter((node) => typeof node.type === 'string').length;
}

function addItem(tree: renderer.ReactTestRenderer): void {
  act(() => {
    tree.root.findByProps({ children: 'add' }).props.onPress();
  });
}

describe('CheckoutScreen notification-off banner', () => {
  beforeEach(() => {
    mockNotificationsEnabled = false;
    mockNotificationsOptedOut = false;
    mockSetNotificationsEnabled.mockClear();
    mockStoredUserOrders = null;
    mockPushUserOrders = undefined;
    mockUseCartValidation.mockReturnValue({
      hasUnavailableItems: false,
      hasQuantityViolations: false,
      canPlaceOrder: true,
      itemValidations: [],
    });
  });

  it('is hidden while the cart is empty', async () => {
    const tree = await renderCheckoutScreen();
    expect(bannerCount(tree)).toBe(0);
  });

  it('stays hidden after the user turns notifications off in app settings', async () => {
    mockNotificationsOptedOut = true;
    const tree = await renderCheckoutScreen();

    addItem(tree);

    expect(bannerCount(tree)).toBe(0);
  });

  it('appears once the cart has items', async () => {
    const tree = await renderCheckoutScreen();
    addItem(tree);
    expect(bannerCount(tree)).toBe(1);
  });

  it('runs the existing notification enablement flow from Enable', async () => {
    jest.useFakeTimers();
    try {
      const tree = await renderCheckoutScreen();
      addItem(tree);

      const enable = tree.root.findByProps({
        testID: 'notification-banner-enable',
      });
      act(() => {
        enable.props.onPress();
      });

      expect(mockSetNotificationsEnabled).toHaveBeenCalledWith(true);

      await act(async () => {
        jest.advanceTimersByTime(2000);
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('shows a loader on Enable for 2s, then closes the banner', async () => {
    jest.useFakeTimers();
    try {
      let resolveEnable!: () => void;
      mockSetNotificationsEnabled.mockClear().mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveEnable = resolve;
          }),
      );

      const tree = await renderCheckoutScreen();
      addItem(tree);

      const enable = tree.root.findByProps({
        testID: 'notification-banner-enable',
      });
      act(() => {
        enable.props.onPress();
      });

      expect(
        tree.root.findByProps({
          testID: 'notification-banner-enable-loading',
        }),
      ).toBeTruthy();
      expect(enable.props.disabled).toBe(true);
      expect(mockSetNotificationsEnabled).toHaveBeenCalledWith(true);

      await act(async () => {
        jest.advanceTimersByTime(2000);
        resolveEnable();
      });

      expect(
        tree.root.findAllByProps({
          testID: 'notification-banner-enable-loading',
        }).length,
      ).toBe(0);
      expect(bannerCount(tree)).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('is hidden while notifications are enabled', async () => {
    mockNotificationsEnabled = true;
    const tree = await renderCheckoutScreen();
    addItem(tree);
    expect(bannerCount(tree)).toBe(0);
  });

  it('renders no banner anywhere in the tree for the empty-cart state', async () => {
    const tree = await renderCheckoutScreen();

    expect(bannerCount(tree)).toBe(0);
    expect(
      tree.root.findAll((node) => node.props?.testID === BANNER_TEST_ID),
    ).toHaveLength(0);
  });

  it('renders no banner anywhere in the tree when notifications are enabled', async () => {
    mockNotificationsEnabled = true;
    const tree = await renderCheckoutScreen();
    addItem(tree);

    expect(bannerCount(tree)).toBe(0);
    expect(
      tree.root.findAll((node) => node.props?.testID === BANNER_TEST_ID),
    ).toHaveLength(0);
  });

  it('stays dismissed until a new order is placed and confirmed, then returns', async () => {
    mockStoredUserOrders = [];
    const tree = await renderCheckoutScreen();
    addItem(tree);
    expect(bannerCount(tree)).toBe(1);

    const close = tree.root.findByProps({
      testID: 'notification-banner-close',
    });
    act(() => {
      close.props.onPress();
    });
    expect(bannerCount(tree)).toBe(0);

    await act(async () => {
      mockPushUserOrders?.();
    });
    expect(bannerCount(tree)).toBe(0);

    mockStoredUserOrders = [{ ...CONFIRMED_ORDER }];
    await act(async () => {
      mockPushUserOrders?.();
    });
    expect(bannerCount(tree)).toBe(1);
  });

  it('scrolls with the checkout content below the header', async () => {
    const tree = await renderCheckoutScreen();
    addItem(tree);

    const banner = tree.root
      .findAllByProps({ testID: BANNER_TEST_ID })
      .find((node) => typeof node.type === 'string');
    expect(banner).toBeDefined();

    const ancestorsOf = (node: renderer.ReactTestInstance) => {
      const chain: renderer.ReactTestInstance[] = [];
      let current = node.parent;
      while (current) {
        chain.push(current);
        current = current.parent;
      }
      return chain;
    };

    const bannerChain = ancestorsOf(banner!);

    expect(
      bannerChain.some((node) => node.props?.testID === 'checkout-screen'),
    ).toBe(true);
    expect(
      bannerChain.some(
        (node) => node.props?.testID === 'checkout-content-inner',
      ),
    ).toBe(true);
    expect(
      bannerChain.some((node) => node.props?.testID === 'checkout-shell'),
    ).toBe(true);

    const headerNode = tree.root
      .findAllByProps({ testID: 'checkout-header' })
      .find((node) => typeof node.type === 'string');
    expect(headerNode).toBeDefined();

    const hostOrder = tree.root.findAll(
      (node) => typeof node.type === 'string',
    );

    expect(hostOrder.indexOf(headerNode!)).toBeGreaterThanOrEqual(0);
    expect(hostOrder.indexOf(headerNode!)).toBeLessThan(
      hostOrder.indexOf(banner!),
    );
  });

  it('removes the scroll-content top gap while the banner is shown', async () => {
    const tree = await renderCheckoutScreen();
    addItem(tree);

    const screen = tree.root
      .findAllByProps({ testID: 'checkout-screen' })
      .find((node) => typeof node.type === 'string');
    const style = StyleSheet.flatten(screen?.props.style);

    expect(style?.paddingTop).toBe(0);
  });

  it('ignores an already-ongoing order and only releases on a new confirmation', async () => {
    mockStoredUserOrders = [{ ...CONFIRMED_ORDER }];
    const tree = await renderCheckoutScreen();
    addItem(tree);
    expect(bannerCount(tree)).toBe(1);

    const close = tree.root.findByProps({
      testID: 'notification-banner-close',
    });
    act(() => {
      close.props.onPress();
    });
    expect(bannerCount(tree)).toBe(0);

    await act(async () => {
      mockPushUserOrders?.();
    });
    expect(bannerCount(tree)).toBe(0);

    mockStoredUserOrders = [
      { ...CONFIRMED_ORDER },
      { ...CONFIRMED_ORDER, orderId: 'ORD-2222' },
    ];
    await act(async () => {
      mockPushUserOrders?.();
    });
    expect(bannerCount(tree)).toBe(1);
  });
});
