jest.mock('../../../profile/hooks/useProfile', () => ({
  useProfile: () => ({ state: { status: 'loading' }, retry: jest.fn() }),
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
}));

jest.mock('../../../cart/services/cartApi', () => ({
  addItemToCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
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
}));
jest.mock('../../../payments/services/razorpayCheckout', () => ({
  openCheckout: jest.fn(),
}));
jest.mock('../../services/ordersApi', () => ({
  listOrders: jest.fn(),
}));

const mockStoredUserOrders: unknown[] | null = null;
jest.mock('../../services/userOrdersStorage', () => ({
  USER_ORDERS_STORAGE_KEY: 'orders.user.v1',
  loadUserOrders: () => Promise.resolve(mockStoredUserOrders),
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

let mockLastConsumeResult: { id: string; name: string }[] = [];
let mockPendingRemovals: { id: string; name: string }[] = [];
const mockRecordRemoval = jest.fn();
const mockConsumeRemovals = jest.fn(() => mockLastConsumeResult);
jest.mock('../../../cart/context/CartWarningContext', () => ({
  CartWarningProvider: ({ children }: { children: React.ReactNode }) =>
    children,
  useCartWarning: () => ({
    pendingRemovals: mockPendingRemovals,
    recordRemoval: mockRecordRemoval,
    consumeRemovals: mockConsumeRemovals,
  }),
}));

jest.mock('../../../toast/context/ToastContext', () => ({
  useToast: () => ({ show: jest.fn(), dismiss: jest.fn() }),
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import strings from '../../../../constants/strings.json';
import {
  SessionProvider,
  useSession,
} from '../../../auth/context/SessionContext';
import { CartProvider } from '../../../cart/context/CartContext';
import { MenuDataProvider } from '../../../menu/context/MenuDataContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { OrdersScreen } from './OrdersScreen';

function SessionRoleSetter() {
  const session = useSession();
  return <Text onPress={() => session.setRole('user')}>role</Text>;
}

async function renderOrdersScreen() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <SessionProvider>
          <CartProvider>
            <MenuDataProvider>
              <OrdersScreen />
              <SessionRoleSetter />
            </MenuDataProvider>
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

describe('OrdersScreen removal banner', () => {
  beforeEach(() => {
    mockLastConsumeResult = [];
    mockPendingRemovals = [];
    mockRecordRemoval.mockClear();
    mockConsumeRemovals.mockClear();
    mockConsumeRemovals.mockImplementation(() => mockLastConsumeResult);
    mockUseCartValidation.mockReturnValue({
      hasUnavailableItems: false,
      hasQuantityViolations: false,
      canPlaceOrder: true,
      itemValidations: [],
    });
  });

  it('shows single-item banner when one item was removed', async () => {
    mockLastConsumeResult = [{ id: 'item-1', name: 'Maggie' }];

    const tree = await renderOrdersScreen();

    const bannerText = findBanner(tree);
    expect(bannerText).toBe(
      strings.realtimeSync.singleItemRemovedFromCart.replace(
        '{itemName}',
        'Maggie',
      ),
    );
  });

  it('shows multi-item banner when multiple items were removed', async () => {
    mockLastConsumeResult = [
      { id: 'item-1', name: 'Maggie' },
      { id: 'item-2', name: 'Egg Rice' },
    ];

    const tree = await renderOrdersScreen();

    const bannerText = findBanner(tree);
    expect(bannerText).toBe(
      strings.realtimeSync.itemsRemovedFromCart.replace(
        '{itemNames}',
        'Maggie and Egg Rice',
      ),
    );
  });

  it('does not show banner when no items were removed', async () => {
    mockLastConsumeResult = [];

    const tree = await renderOrdersScreen();

    expect(findBanner(tree)).toBeNull();
  });

  it('shows banner when removal arrives after component is already mounted', async () => {
    mockLastConsumeResult = [];

    const tree = await renderOrdersScreen();

    expect(findBanner(tree)).toBeNull();

    mockLastConsumeResult = [{ id: 'item-1', name: 'Fried Rice' }];
    mockPendingRemovals = [{ id: 'item-1', name: 'Fried Rice' }];

    await act(async () => {
      tree.update(
        <ThemeProvider>
          <SessionProvider>
            <CartProvider>
              <MenuDataProvider>
                <OrdersScreen />
              </MenuDataProvider>
            </CartProvider>
          </SessionProvider>
        </ThemeProvider>,
      );
    });

    const bannerText = findBanner(tree);
    expect(bannerText).toBe(
      strings.realtimeSync.singleItemRemovedFromCart.replace(
        '{itemName}',
        'Fried Rice',
      ),
    );
  });
});
