jest.mock('../../../profile/hooks/useProfile', () => ({
  useProfile: () => ({ state: { status: 'loading' }, retry: jest.fn() }),
}));

let mockDevicePermission = 0;

jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: () => ({
    hasPermission: jest.fn(async () => mockDevicePermission),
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
  hasNativeFirebaseMessaging: () => true,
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
  saveUserOrders: () => Promise.resolve(),
  optimisticallySetUserOrderStatus: jest.fn().mockResolvedValue(undefined),
  fetchAndCacheRemoteUserOrders: jest.fn().mockResolvedValue(null),
  subscribeToUserOrders: () => jest.fn(),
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform, Text } from 'react-native';
import renderer from 'react-test-renderer';

import {
  SessionProvider,
  useSession,
} from '../../../auth/context/SessionContext';
import { CartProvider, useCart } from '../../../cart/context/CartContext';
import { writeNotificationChoice } from '../../../profile/services/notificationPreference';
import { PaymentLockProvider } from '../../context/PaymentLockContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { CheckoutScreen } from './CheckoutScreen';

const BANNER_TEST_ID = 'checkout-notification-banner';
const originalOS = Platform.OS;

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
  await act(async () => {
    tree.root.findByProps({ children: 'add' }).props.onPress();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return tree;
}

function bannerCount(tree: renderer.ReactTestRenderer): number {
  return tree.root
    .findAllByProps({ testID: BANNER_TEST_ID })
    .filter((node) => typeof node.type === 'string').length;
}

describe('CheckoutScreen banner through the real preference path', () => {
  beforeEach(async () => {
    (Platform as { OS: string }).OS = 'android';
    (NativeModules as Record<string, unknown>).NativeRNFBTurboApp = {};
    mockDevicePermission = 0;
    mockUseCartValidation.mockReturnValue({
      hasUnavailableItems: false,
      hasQuantityViolations: false,
      canPlaceOrder: true,
      itemValidations: [],
    });
    await AsyncStorage.clear();
  });

  afterAll(() => {
    (Platform as { OS: string }).OS = originalOS;
  });

  it('shows when the device permission is off', async () => {
    const tree = await renderCheckoutScreen();
    expect(bannerCount(tree)).toBe(1);
  });

  it('shows when the device blocks a previously opted-in member', async () => {
    await writeNotificationChoice(true);
    const tree = await renderCheckoutScreen();
    expect(bannerCount(tree)).toBe(1);
  });

  it('hides when the device permission is on', async () => {
    mockDevicePermission = 1;
    const tree = await renderCheckoutScreen();
    expect(bannerCount(tree)).toBe(0);
  });
});
