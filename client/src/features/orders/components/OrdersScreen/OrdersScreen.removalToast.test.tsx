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
  setItemQuantity: jest.fn().mockResolvedValue({ ok: true, synced: false }),
  removeItemFromCart: jest.fn().mockResolvedValue({ ok: true, synced: false }),
  setCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
}));

jest.mock('../../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({
    currentUser: { uid: 'user-1', getIdToken: async () => 'tok-1' },
  }),
  getFirebaseFirestore: () => ({}),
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
}));
jest.mock('../../services/ordersApi', () => ({
  listOrders: jest.fn(),
}));

jest.mock('../../services/userOrdersStorage', () => ({
  USER_ORDERS_STORAGE_KEY: 'orders.user.v1',
  loadUserOrders: () => Promise.resolve(null),
  saveUserOrders: () => Promise.resolve(),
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
  useToast: () => ({ show: jest.fn(), dismiss: jest.fn() }),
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

let mockMenuItems: (typeof MAGGIE_ITEM)[] = [MAGGIE_ITEM];

jest.mock('../../../menu/context/MenuDataContext', () => ({
  MenuDataProvider: ({ children }: { children: React.ReactNode }) => children,
  useMenuData: () => ({
    items: mockMenuItems,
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

import strings from '../../../../constants/strings.json';
import {
  SessionProvider,
  useSession,
} from '../../../auth/context/SessionContext';
import { CartProvider, useCart } from '../../../cart/context/CartContext';
import { PaymentLockProvider } from '../../context/PaymentLockContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { OrdersScreen } from './OrdersScreen';

function SessionRoleSetter() {
  const session = useSession();
  return <Text onPress={() => session.setRole('user')}>role</Text>;
}

function CartItemAdder() {
  const { increment } = useCart();
  return <Text onPress={() => increment('item-1')}>add</Text>;
}

function CartItemRemover() {
  const { remove } = useCart();
  return <Text onPress={() => remove('item-1')}>remove</Text>;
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
              <CartItemRemover />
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

function findBanner(tree: renderer.ReactTestRenderer): string | null {
  try {
    const banner = tree.root.findByProps({ testID: 'removal-banner' });
    const textNode = banner.findAll(
      (n) =>
        n.props.testID === undefined && typeof n.props.children === 'string',
    );
    return textNode.length > 0 ? textNode[0]!.props.children : null;
  } catch {
    return null;
  }
}

function switchTab(
  tree: renderer.ReactTestRenderer,
  key: 'ongoing' | 'delivered',
): void {
  act(() => {
    tree.root.findByProps({ testID: `status-tab-${key}` }).props.onPress();
  });
}

function isItemInCart(
  tree: renderer.ReactTestRenderer,
  itemId: string,
): boolean {
  try {
    tree.root.findByProps({ testID: `order-line-${itemId}` });
    return true;
  } catch {
    return false;
  }
}

describe('OrdersScreen reactive item removal', () => {
  beforeEach(() => {
    mockMenuItems = [{ ...MAGGIE_ITEM }];
    mockUseCartValidation.mockReturnValue({
      hasUnavailableItems: false,
      hasQuantityViolations: false,
      canPlaceOrder: true,
      itemValidations: [],
    });
  });

  it('removes a hidden item from cart and shows a toast', async () => {
    const tree = await renderOrdersScreen();

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(isItemInCart(tree, 'item-1')).toBe(true);
    expect(
      tree.root.findByProps({ testID: 'orders-grand-total' }).props.children,
    ).toBe('₹40.00');

    mockMenuItems = [
      {
        id: 'item-1',
        name: 'Maggie',
        price: 40,
        imageUrl: null,
        isAvailable: false,
        minQuantity: null,
        categoryId: 'cat-1',
        description: '',
      },
    ];

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(isItemInCart(tree, 'item-1')).toBe(false);

    const toast = tree.root.findByProps({ testID: 'removal-banner' });
    expect(toast).toBeDefined();
    const toastTexts = toast.findAllByType(Text);
    const toastText = toastTexts.find(
      (t) => typeof t.props.children === 'string',
    );
    expect(toastText!.props.children).toBe(
      strings.orders.itemHidden.replace('{name}', 'Maggie'),
    );
  });

  it('removes a deleted item from cart and shows a toast', async () => {
    const tree = await renderOrdersScreen();

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(isItemInCart(tree, 'item-1')).toBe(true);

    mockMenuItems = [];

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(isItemInCart(tree, 'item-1')).toBe(false);

    const toast = tree.root.findByProps({ testID: 'removal-banner' });
    expect(toast).toBeDefined();
    const toastTexts = toast.findAllByType(Text);
    const toastText = toastTexts.find(
      (t) => typeof t.props.children === 'string',
    );
    expect(toastText!.props.children).toBe(
      strings.orders.itemDeleted.replace('{name}', 'Maggie'),
    );
  });

  it('does not show toast when items have not changed', async () => {
    const tree = await renderOrdersScreen();

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(findBanner(tree)).toBeNull();
  });

  it('does not show the unavailable toast on the delivered tab', async () => {
    const tree = await renderOrdersScreen();

    switchTab(tree, 'delivered');

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockMenuItems = [
      {
        id: 'item-1',
        name: 'Maggie',
        price: 40,
        imageUrl: null,
        isAvailable: false,
        minQuantity: null,
        categoryId: 'cat-1',
        description: '',
      },
    ];

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(findBanner(tree)).toBeNull();
  });

  it('switching to the delivered tab hides an already-shown unavailable toast', async () => {
    const tree = await renderOrdersScreen();

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    mockMenuItems = [
      {
        id: 'item-1',
        name: 'Maggie',
        price: 40,
        imageUrl: null,
        isAvailable: false,
        minQuantity: null,
        categoryId: 'cat-1',
        description: '',
      },
    ];

    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(findBanner(tree)).toBe(
      strings.orders.itemHidden.replace('{name}', 'Maggie'),
    );

    switchTab(tree, 'delivered');

    expect(findBanner(tree)).toBeNull();
  });
});
