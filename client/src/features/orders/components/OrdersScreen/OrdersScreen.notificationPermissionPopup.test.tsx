import { Platform } from 'react-native';

jest.mock('../../../profile/hooks/useProfile', () => ({
  useProfile: () => ({ state: { status: 'loading' }, retry: jest.fn() }),
}));

let mockNotificationsEnabled = true;
const mockSetNotificationsEnabled = jest.fn();

jest.mock('../../../profile/hooks/useNotificationPreference', () => ({
  useNotificationPreference: () => ({
    enabled: mockNotificationsEnabled,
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

jest.mock('../../services/userOrdersStorage', () => ({
  USER_ORDERS_STORAGE_KEY: 'orders.user.v1',
  loadUserOrders: () => Promise.resolve(null),
  loadUserOrderCounts: () => Promise.resolve(null),
  saveUserOrders: () => Promise.resolve(),
  optimisticallySetUserOrderStatus: jest.fn().mockResolvedValue(undefined),
  fetchAndCacheRemoteUserOrders: jest.fn().mockResolvedValue(null),
  subscribeToUserOrders: () => jest.fn(),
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
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

import {
  SessionProvider,
  useSession,
} from '../../../auth/context/SessionContext';
import { CartProvider, useCart } from '../../../cart/context/CartContext';
import { PaymentLockProvider } from '../../context/PaymentLockContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { OrdersScreen } from './OrdersScreen';

const BANNER_TEST_ID = 'orders-notification-banner';
const POPUP_TITLE = 'notification-popup-title';
const POPUP_CLOSE = 'notification-popup-close';

function SessionRoleSetter() {
  const session = useSession();
  return <Text onPress={() => session.setRole('user')}>role</Text>;
}

function CartItemAdder() {
  const { increment } = useCart();
  return <Text onPress={() => increment('item-1')}>add</Text>;
}

async function renderOrdersScreen() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <SessionProvider>
          <CartProvider>
            <PaymentLockProvider>
              <OrdersScreen />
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

function popupTitleCount(tree: renderer.ReactTestRenderer): number {
  return tree.root
    .findAllByProps({ testID: POPUP_TITLE })
    .filter((node) => typeof node.type === 'string').length;
}

function addItem(tree: renderer.ReactTestRenderer): void {
  act(() => {
    tree.root.findByProps({ children: 'add' }).props.onPress();
  });
}

function pressEnable(tree: renderer.ReactTestRenderer): void {
  const enable = tree.root.findByProps({
    testID: 'notification-banner-enable',
  });
  act(() => {
    enable.props.onPress();
  });
}

describe('OrdersScreen notification permission popup (web)', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    mockNotificationsEnabled = false;
    mockSetNotificationsEnabled.mockClear();
    Platform.OS = 'web';
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  it('does not show the popup while notifications are enabled', async () => {
    mockNotificationsEnabled = true;
    const tree = await renderOrdersScreen();
    addItem(tree);
    expect(bannerCount(tree)).toBe(0);
    expect(popupTitleCount(tree)).toBe(0);
  });

  it('shows the popup when Enable is pressed on web', async () => {
    const tree = await renderOrdersScreen();
    addItem(tree);
    expect(bannerCount(tree)).toBe(1);

    pressEnable(tree);

    expect(popupTitleCount(tree)).toBe(1);
    expect(
      tree.root.findByProps({ children: 'Enable Notifications' }),
    ).toBeTruthy();
  });

  it('does not directly enable notifications when Enable is pressed on web', async () => {
    const tree = await renderOrdersScreen();
    addItem(tree);

    pressEnable(tree);

    expect(mockSetNotificationsEnabled).not.toHaveBeenCalled();
  });

  it('dismisses the popup via the X button', async () => {
    const tree = await renderOrdersScreen();
    addItem(tree);
    pressEnable(tree);
    expect(popupTitleCount(tree)).toBe(1);

    const close = tree.root.findByProps({ testID: POPUP_CLOSE });
    act(() => {
      close.props.onPress();
    });

    expect(popupTitleCount(tree)).toBe(0);
    expect(bannerCount(tree)).toBe(1);
  });
});
