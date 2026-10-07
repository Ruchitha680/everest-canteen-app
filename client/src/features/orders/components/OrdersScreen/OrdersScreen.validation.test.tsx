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

let mockStoredUserOrders: unknown[] | null;
jest.mock('../../services/userOrdersStorage', () => ({
  USER_ORDERS_STORAGE_KEY: 'orders.user.v1',
  loadUserOrders: () => Promise.resolve(mockStoredUserOrders),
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

jest.mock('../../../toast/context/ToastContext', () => ({
  useToast: () => ({
    show: jest.fn(),
    dismiss: jest.fn(),
    isActive: () => false,
  }),
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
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
import { OrdersScreen } from './OrdersScreen';

function SessionRoleSetter() {
  const session = useSession();
  return <Text onPress={() => session.setRole('user')}>role</Text>;
}

function TapToAdd({ itemId }: { itemId: string }) {
  const { increment } = useCart();
  return <Text onPress={() => increment(itemId)}>add</Text>;
}

async function renderWithValidation(
  validation: ReturnType<typeof mockUseCartValidation>,
) {
  mockUseCartValidation.mockReturnValue(validation);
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
                <OrdersScreen />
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
  const add = tree.root.findByProps({ children: 'add' });
  await act(async () => {
    add.props.onPress();
  });
  return tree;
}

describe('OrdersScreen — minimum quantity warnings', () => {
  beforeEach(() => {
    mockStoredUserOrders = null;
  });

  it('disables Place Order when validation reports quantity violation', async () => {
    const tree = await renderWithValidation({
      hasUnavailableItems: false,
      hasQuantityViolations: true,
      canPlaceOrder: false,
      itemValidations: [
        {
          itemId: 'breakfast-aloo-paratha',
          itemName: 'Aloo Paratha',
          isUnavailable: false,
          isBelowMinimum: true,
          requiredMinimum: 5,
          currentQuantity: 2,
        },
      ],
    });

    const button = tree.root.findByProps({ testID: 'place-order-button' });
    expect(button.props.accessibilityState.disabled).toBe(true);
  });

  it('shows InlineWarning when cart qty < minimum', async () => {
    const tree = await renderWithValidation({
      hasUnavailableItems: false,
      hasQuantityViolations: true,
      canPlaceOrder: false,
      itemValidations: [
        {
          itemId: 'breakfast-aloo-paratha',
          itemName: 'Aloo Paratha',
          isUnavailable: false,
          isBelowMinimum: true,
          requiredMinimum: 5,
          currentQuantity: 2,
        },
      ],
    });

    const warning = tree.root.findByProps({
      testID: 'warning-breakfast-aloo-paratha',
    });
    expect(warning).toBeTruthy();
    const expectedMessage = strings.realtimeSync.minQuantityWarning
      .replace('{itemName}', 'Aloo Paratha')
      .replace('{minQty}', '5');
    expect(warning.props.message).toBe(expectedMessage);
  });

  it('hides InlineWarning when qty meets minimum', async () => {
    const tree = await renderWithValidation({
      hasUnavailableItems: false,
      hasQuantityViolations: false,
      canPlaceOrder: true,
      itemValidations: [
        {
          itemId: 'breakfast-aloo-paratha',
          itemName: 'Aloo Paratha',
          isUnavailable: false,
          isBelowMinimum: false,
          requiredMinimum: 5,
          currentQuantity: 5,
        },
      ],
    });

    const warnings = tree.root.findAllByProps({
      testID: 'warning-breakfast-aloo-paratha',
    });
    expect(warnings.length).toBe(0);
  });

  it('re-enables Place Order when all items valid', async () => {
    const tree = await renderWithValidation({
      hasUnavailableItems: false,
      hasQuantityViolations: false,
      canPlaceOrder: true,
      itemValidations: [
        {
          itemId: 'breakfast-aloo-paratha',
          itemName: 'Aloo Paratha',
          isUnavailable: false,
          isBelowMinimum: false,
          requiredMinimum: 5,
          currentQuantity: 5,
        },
      ],
    });

    const button = tree.root.findByProps({ testID: 'place-order-button' });
    expect(button.props.accessibilityState.disabled).toBe(false);
  });
});
