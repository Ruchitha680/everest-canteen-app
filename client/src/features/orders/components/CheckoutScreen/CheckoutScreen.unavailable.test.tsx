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
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
    dismissTo: jest.fn(),
  }),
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

jest.mock('../../../cart/services/cartStorage', () => ({
  subscribeToCartStorage: jest.fn(() => jest.fn()),
  loadCartQuantities: jest.fn().mockResolvedValue({}),
  saveCartQuantities: jest.fn().mockResolvedValue(undefined),
  clearCartQuantities: jest.fn().mockResolvedValue(undefined),
  loadCookingRequest: jest.fn().mockResolvedValue(''),
  saveCookingRequest: jest.fn().mockResolvedValue(undefined),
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
  isNativeRazorpayAvailable: jest.fn(() => false),
}));
jest.mock('../../services/ordersApi', () => ({
  listOrders: jest.fn().mockResolvedValue({ orders: [] }),
}));

jest.mock('../../services/userOrdersStorage', () => ({
  USER_ORDERS_STORAGE_KEY: 'orders.user.v1',
  loadUserOrders: () => Promise.resolve(null),
  saveUserOrders: () => Promise.resolve(),
  optimisticallySetUserOrderStatus: jest.fn().mockResolvedValue(undefined),
  fetchAndCacheRemoteUserOrders: jest.fn().mockResolvedValue(null),
  subscribeToUserOrders: () => jest.fn(),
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

const mockUseOrderRemovalToast = jest.fn();
jest.mock('../../hooks/useOrderRemovalToast', () => ({
  useOrderRemovalToast: (...args: unknown[]) =>
    mockUseOrderRemovalToast(...args),
}));

const MAGGIE = {
  id: 'item-1',
  name: 'Maggie',
  price: 40,
  imageUrl: null,
  isAvailable: true,
  minQuantity: null,
  categoryId: 'cat-1',
  description: '',
};

const PANEER = {
  id: 'item-2',
  name: 'Paneer',
  price: 60,
  imageUrl: null,
  isAvailable: true,
  minQuantity: null,
  categoryId: 'cat-1',
  description: '',
};

let mockMenuItems: (typeof MAGGIE)[] = [MAGGIE, PANEER];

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
import { MenuDataProvider } from '../../../menu/context/MenuDataContext';
import { PaymentLockProvider } from '../../context/PaymentLockContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { CheckoutScreen } from './CheckoutScreen';

function SessionRoleSetter() {
  const session = useSession();
  return <Text onPress={() => session.setRole('user')}>role</Text>;
}

function CartItemAdder({ itemId }: { itemId: string }) {
  const { increment } = useCart();
  return <Text onPress={() => increment(itemId)}>{`add-${itemId}`}</Text>;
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
                <CartItemAdder itemId="item-1" />
                <CartItemAdder itemId="item-2" />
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
  return tree;
}

function addToCart(tree: renderer.ReactTestRenderer, itemId: string): void {
  act(() => {
    tree.root.findByProps({ children: `add-${itemId}` }).props.onPress();
  });
}

function removeLine(tree: renderer.ReactTestRenderer, itemId: string): void {
  act(() => {
    tree.root.findByProps({ testID: `cart-remove-${itemId}` }).props.onPress();
  });
}

function placeOrderButton(tree: renderer.ReactTestRenderer) {
  return tree.root.findByProps({ testID: 'place-order-button' });
}

function flatStyle(node: renderer.ReactTestInstance): Record<string, unknown> {
  const style = node.props.style;
  return Array.isArray(style)
    ? Object.assign({}, ...style.filter(Boolean))
    : (style as Record<string, unknown>);
}

function findByChildren(
  tree: renderer.ReactTestRenderer,
  children: unknown,
): renderer.ReactTestInstance {
  return tree.root.findByProps({ children });
}

async function renderWithUnavailableLine() {
  mockMenuItems = [{ ...MAGGIE, isAvailable: false }, PANEER];
  const tree = await renderCheckout();
  addToCart(tree, 'item-1');
  return tree;
}

beforeEach(() => {
  mockMenuItems = [MAGGIE, PANEER];
  mockUseOrderRemovalToast.mockReset();
});

describe('CheckoutScreen unavailable cart lines', () => {
  it('shows unavailable text beneath a fully visible name', async () => {
    const tree = await renderWithUnavailableLine();

    const row = tree.root.findByProps({ testID: 'order-line-item-1' });
    expect(
      findByChildren(tree, strings.realtimeSync.unavailableBadge),
    ).toBeDefined();

    const nameStyle = flatStyle(findByChildren(tree, 'Maggie'));
    expect(nameStyle.textDecorationLine).toBeUndefined();
    expect(nameStyle.color).toBeDefined();
    expect(flatStyle(row).opacity).toBeUndefined();
  });

  it('keeps the unavailable banner until it is explicitly dismissed', async () => {
    const tree = await renderWithUnavailableLine();

    expect(
      tree.root.findByProps({ testID: 'checkout-unavailable-banner-body' })
        .props.children,
    ).toBe(strings.checkout.unavailableBodyOne.replace('{name}', 'Maggie'));
    expect(
      tree.root
        .findByProps({ testID: 'checkout-content-inner' })
        .findAllByProps({ testID: 'checkout-unavailable-banner' })
        .filter((node) => typeof node.type === 'string'),
    ).toHaveLength(1);

    removeLine(tree, 'item-1');

    expect(
      tree.root.findByProps({ testID: 'checkout-unavailable-banner' }),
    ).toBeDefined();

    act(() => {
      tree.root
        .findByProps({ testID: 'checkout-unavailable-banner-close' })
        .props.onPress();
    });

    expect(() =>
      tree.root.findByProps({ testID: 'checkout-unavailable-banner' }),
    ).toThrow();
  });

  it('hides the unavailable banner when the item becomes available again', async () => {
    const tree = await renderWithUnavailableLine();

    expect(
      tree.root.findByProps({ testID: 'checkout-unavailable-banner' }),
    ).toBeDefined();

    mockMenuItems = [MAGGIE, PANEER];
    addToCart(tree, 'item-2');

    expect(() =>
      tree.root.findByProps({ testID: 'checkout-unavailable-banner' }),
    ).toThrow();
  });

  it('hides the stepper but not removal for an unavailable line', async () => {
    const tree = await renderWithUnavailableLine();

    expect(() =>
      tree.root.findByProps({ testID: 'cart-stepper-item-1' }),
    ).toThrow();

    const remove = tree.root.findByProps({ testID: 'cart-remove-item-1' });
    expect(remove.props.accessibilityState?.disabled).toBeFalsy();

    removeLine(tree, 'item-1');

    expect(() =>
      tree.root.findByProps({ testID: 'order-line-item-1' }),
    ).toThrow();
  });

  it('blocks Place Order while an unavailable line is present', async () => {
    const tree = await renderWithUnavailableLine();

    expect(placeOrderButton(tree).props.accessibilityState.disabled).toBe(true);
  });

  it('re-enables Place Order once every unavailable line is removed', async () => {
    const tree = await renderWithUnavailableLine();
    addToCart(tree, 'item-2');

    expect(placeOrderButton(tree).props.accessibilityState.disabled).toBe(true);

    removeLine(tree, 'item-1');

    expect(placeOrderButton(tree).props.accessibilityState.disabled).toBe(
      false,
    );
  });

  it('still allows Place Order when no line is unavailable', async () => {
    const tree = await renderCheckout();
    addToCart(tree, 'item-1');
    addToCart(tree, 'item-2');

    expect(placeOrderButton(tree).props.accessibilityState.disabled).toBe(
      false,
    );
  });

  it('mounts the reactive removal watcher with the menu items and active true', async () => {
    const tree = await renderWithUnavailableLine();

    expect(mockUseOrderRemovalToast).toHaveBeenCalledWith({
      items: mockMenuItems,
      active: true,
    });
    expect(tree.root.findByProps({ testID: 'checkout-screen' })).toBeDefined();
  });
});
