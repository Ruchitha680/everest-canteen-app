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
  loadUserOrderCounts: () => Promise.resolve(null),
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

const PANEER_ITEM = {
  id: 'item-2',
  name: 'Paneer',
  price: 60,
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
import { ToastProvider } from '../../../toast/context/ToastContext';
import { PaymentLockProvider } from '../../context/PaymentLockContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { OrdersScreen } from './OrdersScreen';

function SessionRoleSetter() {
  const session = useSession();
  return <Text onPress={() => session.setRole('user')}>role</Text>;
}

function CartItemAdder({ itemId }: { itemId: string }) {
  const { increment } = useCart();
  return <Text onPress={() => increment(itemId)}>{`add-${itemId}`}</Text>;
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
        <ToastProvider>
          <SessionProvider>
            <CartProvider>
              <PaymentLockProvider>
                <OrdersScreen />
                <SessionRoleSetter />
                <CartItemAdder itemId="item-1" />
                <CartItemAdder itemId="item-2" />
                <CartItemRemover />
              </PaymentLockProvider>
            </CartProvider>
          </SessionProvider>
        </ToastProvider>
      </ThemeProvider>,
    );
  });
  await act(async () => {
    tree.root.findByProps({ children: 'role' }).props.onPress();
  });
  return tree;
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

  function addToCart(tree: renderer.ReactTestRenderer, itemId: string): void {
    act(() => {
      tree.root.findByProps({ children: `add-${itemId}` }).props.onPress();
    });
  }

  function findRemovalToast(
    tree: renderer.ReactTestRenderer,
  ): renderer.ReactTestInstance | null {
    const toasts = tree.root.findAllByProps({ testID: 'global-toast' });
    return toasts.length > 0 ? (toasts[0] as renderer.ReactTestInstance) : null;
  }

  it('removes a hidden item from cart and shows a toast', async () => {
    const tree = await renderOrdersScreen();

    addToCart(tree, 'item-1');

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

    addToCart(tree, 'item-1');

    expect(isItemInCart(tree, 'item-1')).toBe(false);

    const toast = findRemovalToast(tree);
    expect(toast).not.toBeNull();
    expect(toast?.props.message).toBe(
      strings.orders.itemHidden.replace('{name}', 'Maggie'),
    );
    expect(toast?.props.type).toBe('error');
  });

  it('removes a deleted item from cart and shows a toast', async () => {
    const tree = await renderOrdersScreen();

    addToCart(tree, 'item-1');

    expect(isItemInCart(tree, 'item-1')).toBe(true);

    mockMenuItems = [];

    addToCart(tree, 'item-1');

    expect(isItemInCart(tree, 'item-1')).toBe(false);

    const toast = findRemovalToast(tree);
    expect(toast).not.toBeNull();
    expect(toast?.props.message).toBe(
      strings.orders.itemDeleted.replace('{name}', 'Maggie'),
    );
  });

  it('does not show toast when items have not changed', async () => {
    const tree = await renderOrdersScreen();

    addToCart(tree, 'item-1');

    expect(findRemovalToast(tree)).toBeNull();
  });

  it('does not show the unavailable toast on the delivered tab', async () => {
    const tree = await renderOrdersScreen();

    switchTab(tree, 'delivered');

    addToCart(tree, 'item-1');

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

    addToCart(tree, 'item-1');

    expect(findRemovalToast(tree)).toBeNull();
  });

  it('dismisses an already-shown unavailable toast when switching to the delivered tab', async () => {
    const tree = await renderOrdersScreen();

    addToCart(tree, 'item-1');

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

    addToCart(tree, 'item-1');

    expect(findRemovalToast(tree)).not.toBeNull();

    switchTab(tree, 'delivered');

    expect(findRemovalToast(tree)).toBeNull();
  });

  it('shows a single merged toast when multiple items are removed across separate updates', async () => {
    const tree = await renderOrdersScreen();

    mockMenuItems = [{ ...MAGGIE_ITEM }, { ...PANEER_ITEM }];

    addToCart(tree, 'item-1');
    addToCart(tree, 'item-2');

    expect(isItemInCart(tree, 'item-1')).toBe(true);
    expect(isItemInCart(tree, 'item-2')).toBe(true);

    mockMenuItems = [{ ...PANEER_ITEM }];

    addToCart(tree, 'item-1');

    expect(isItemInCart(tree, 'item-1')).toBe(false);

    mockMenuItems = [];

    addToCart(tree, 'item-2');

    expect(isItemInCart(tree, 'item-2')).toBe(false);

    const toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast.props.message).toBe(
      strings.orders.itemsDeleted.replace('{names}', 'Maggie, Paneer'),
    );
  });

  it('does not carry stale names into a later, separate removal toast', async () => {
    jest.useFakeTimers();
    const tree = await renderOrdersScreen();

    mockMenuItems = [{ ...MAGGIE_ITEM }, { ...PANEER_ITEM }];

    addToCart(tree, 'item-1');
    addToCart(tree, 'item-2');

    mockMenuItems = [{ ...PANEER_ITEM }];

    addToCart(tree, 'item-1');

    expect(findRemovalToast(tree)?.props.message).toBe(
      strings.orders.itemDeleted.replace('{name}', 'Maggie'),
    );

    act(() => {
      jest.advanceTimersByTime(4000);
    });

    expect(findRemovalToast(tree)).toBeNull();

    mockMenuItems = [];

    addToCart(tree, 'item-2');

    const toast = findRemovalToast(tree);
    expect(toast).not.toBeNull();
    expect(toast?.props.message).toBe(
      strings.orders.itemDeleted.replace('{name}', 'Paneer'),
    );

    jest.useRealTimers();
  });
});
