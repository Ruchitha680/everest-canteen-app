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
  useNavigation: () => ({ addListener: () => () => undefined }),
  useFocusEffect: () => undefined,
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

import strings from '../../../../constants/strings.json';
import { formatOrderAmount } from '../../services/formatOrderAmount';
import {
  SessionProvider,
  useSession,
} from '../../../auth/context/SessionContext';
import { CartProvider } from '../../../cart/context/CartContext';
import { MenuDataProvider } from '../../../menu/context/MenuDataContext';
import { PaymentLockProvider } from '../../context/PaymentLockContext';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { OrdersScreen } from './OrdersScreen';
import { ApiError } from '../../../../services/api/apiClient';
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

const mockListOrders = jest.fn();
const mockCancelOwnOrder = jest.fn();

jest.mock('../../services/ordersApi', () => ({
  listOrders: (...args: unknown[]) => mockListOrders(...args),
  cancelOwnOrder: (...args: unknown[]) => mockCancelOwnOrder(...args),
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

let mockStoredUserOrders: OrderSummary[] | null = null;
let mockPushUserOrders: (() => void) | undefined;
const mockOptimistic = jest.fn();

jest.mock('../../services/userOrdersStorage', () => ({
  USER_ORDERS_STORAGE_KEY: 'orders.user.v1',
  loadUserOrders: () => Promise.resolve(mockStoredUserOrders),
  loadUserOrderCounts: () => Promise.resolve(null),
  saveUserOrders: jest.fn().mockResolvedValue(undefined),
  optimisticallySetUserOrderStatus: (...args: unknown[]) =>
    mockOptimistic(...args),
  fetchAndCacheRemoteUserOrders: jest.fn().mockResolvedValue(null),
  subscribeToUserOrders: (handler: () => void) => {
    mockPushUserOrders = handler;
    return () => undefined;
  },
}));

let mockRefundFeature = true;

jest.mock('../../../../services/featureFlags/FeatureFlagsContext', () => ({
  useFeatureFlags: () => ({
    flags: { refundFeature: mockRefundFeature },
    isLoading: false,
    refresh: jest.fn(),
  }),
}));

const PLACED: OrderSummary = {
  orderId: 'ORD-2633',
  uid: 'user-1',
  status: 'Confirmed',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [
    {
      itemId: 'snacks-samosa',
      name: 'Samosa',
      unitPriceRupees: 20,
      quantity: 2,
      lineAmountPaise: 4000,
    },
  ],
  amountPaise: 4000,
  currency: 'INR',
};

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

async function flushMicrotasks(): Promise<void> {
  for (let tick = 0; tick < 6; tick += 1) {
    await Promise.resolve();
  }
}

async function renderScreen(): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <SessionProvider>
          <MenuDataProvider>
            <CartProvider>
              <PaymentLockProvider>
                <SessionRoleSetter />
                <OrdersScreen />
              </PaymentLockProvider>
            </CartProvider>
          </MenuDataProvider>
        </SessionProvider>
      </ThemeProvider>,
    );
  });
  await act(async () => {
    await flushMicrotasks();
  });
  act(() => {
    tree.root.findByProps({ children: 'role' }).props.onPress();
  });
  await act(async () => {
    await flushMicrotasks();
  });
  return tree;
}

function dialogTexts(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findByProps({ testID: 'order-cancellation-dialog' })
    .findAllByType(Text)
    .flatMap((node) =>
      Array.isArray(node.props.children)
        ? node.props.children
        : [node.props.children],
    )
    .filter((child): child is string => typeof child === 'string');
}

describe('customer cancel on the Orders screen', () => {
  beforeEach(() => {
    mockRefundFeature = true;
    mockStoredUserOrders = [PLACED];
    mockOptimistic.mockReset();
    mockOptimistic.mockResolvedValue(undefined);
    mockCancelOwnOrder.mockReset();
    mockListOrders.mockReset();
    mockListOrders.mockResolvedValue({ orders: [PLACED] });
    mockPushUserOrders = undefined;
  });

  it('shows a Cancel order button in the footer for a placed order', async () => {
    const tree = await renderScreen();

    const cancel = tree.root.findByProps({ testID: 'cancel-order-ORD-2633' });
    expect(cancel.props.accessibilityState.disabled).toBe(false);
    expect(
      cancel.findByProps({ children: strings.orders.cancelOrderAction }),
    ).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'accept-order-ORD-2633' }),
    ).toThrow();
    expect(() =>
      tree.root.findByProps({ testID: 'mark-done-ORD-2633' }),
    ).toThrow();
    expect(() =>
      tree.root.findByProps({ testID: 'order-status-badge' }),
    ).toThrow();
    expect(() => tree.root.findByProps({ testID: 'order-total' })).toThrow();
  });

  it('shows a disabled Cancel order button when the feature flag is off', async () => {
    mockRefundFeature = false;
    const tree = await renderScreen();

    expect(
      tree.root.findByProps({ testID: 'cancel-order-ORD-2633' }).props
        .accessibilityState.disabled,
    ).toBe(true);
    expect(() =>
      tree.root.findByProps({ testID: 'order-status-badge' }),
    ).toThrow();
  });

  it('asks for confirmation before sending the request', async () => {
    const tree = await renderScreen();

    act(() => {
      tree.root
        .findByProps({ testID: 'cancel-order-ORD-2633' })
        .props.onPress();
    });

    expect(mockCancelOwnOrder).not.toHaveBeenCalled();
    expect(
      tree.root.findByProps({ testID: 'order-cancellation-dialog' }),
    ).toBeDefined();
  });

  it('closes the dialog without sending the request when "Keep order" is pressed', async () => {
    const tree = await renderScreen();

    act(() => {
      tree.root
        .findByProps({ testID: 'cancel-order-ORD-2633' })
        .props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    act(() => {
      tree.root
        .findByProps({ testID: 'confirm-delete-cancel' })
        .props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    expect(() =>
      tree.root.findByProps({ testID: 'order-cancellation-dialog' }),
    ).toThrow();
    expect(mockCancelOwnOrder).not.toHaveBeenCalled();
  });

  it('never renders the uninterpolated "{amount}" template and closes on dismiss', async () => {
    const tree = await renderScreen();

    act(() => {
      tree.root
        .findByProps({ testID: 'cancel-order-ORD-2633' })
        .props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    expect(dialogTexts(tree).join(' ')).not.toContain('{amount}');

    act(() => {
      tree.root
        .findByProps({ testID: 'confirm-delete-cancel' })
        .props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    expect(() =>
      tree.root.findByProps({ testID: 'order-cancellation-dialog' }),
    ).toThrow();
  });

  it('cancels the order once confirmed', async () => {
    mockCancelOwnOrder.mockResolvedValue({
      order: {
        ...PLACED,
        status: 'Cancelled',
        refundStatus: 'processed',
        refundAmountPaise: PLACED.amountPaise,
      },
    });
    const tree = await renderScreen();

    act(() => {
      tree.root
        .findByProps({ testID: 'cancel-order-ORD-2633' })
        .props.onPress();
    });
    await act(async () => {
      tree.root
        .findByProps({ testID: 'confirm-delete-accept' })
        .props.onPress();
      await flushMicrotasks();
    });

    expect(mockCancelOwnOrder).toHaveBeenCalledWith('tok-1', 'ORD-2633');
    expect(mockOptimistic).toHaveBeenCalledWith('ORD-2633', 'Cancelled');
    expect(
      tree.root.findAllByProps({ testID: 'orders-cancel-notice' }),
    ).toHaveLength(0);
  });

  it('names the exact refund amount in the confirmation dialog', async () => {
    const tree = await renderScreen();

    act(() => {
      tree.root
        .findByProps({ testID: 'cancel-order-ORD-2633' })
        .props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    const texts = dialogTexts(tree);
    expect(texts).toContain(strings.orders.cancelDialogTitle);
    expect(texts).toContain(
      strings.orders.cancelDialogBody.replace(
        '{amount}',
        formatOrderAmount(PLACED.amountPaise),
      ),
    );
    expect(texts).not.toContain('{amount}');
  });

  it('labels the confirm action "Yes, cancel"', async () => {
    const tree = await renderScreen();

    act(() => {
      tree.root
        .findByProps({ testID: 'cancel-order-ORD-2633' })
        .props.onPress();
    });
    await act(async () => {
      await flushMicrotasks();
    });

    const confirmButton = tree.root.findByProps({
      testID: 'confirm-delete-accept',
    });
    expect(confirmButton.props.accessibilityLabel).toBe(
      strings.orders.cancelOrderConfirm,
    );
    expect(confirmButton.props.accessibilityLabel).toBe('Yes, cancel');
  });

  it('explains an unrefundable order when the server rejects with 422', async () => {
    mockCancelOwnOrder.mockRejectedValue(
      new ApiError(422, 'UNPROCESSABLE', 'no payment record'),
    );
    const tree = await renderScreen();

    act(() => {
      tree.root
        .findByProps({ testID: 'cancel-order-ORD-2633' })
        .props.onPress();
    });
    await act(async () => {
      tree.root
        .findByProps({ testID: 'confirm-delete-accept' })
        .props.onPress();
      await flushMicrotasks();
    });

    expect(
      tree.root.findByProps({ testID: 'orders-cancel-notice' }).props.children,
    ).toBe(strings.orders.cancelUnrefundable);
    expect(mockOptimistic).not.toHaveBeenCalled();
  });

  it('explains the refusal when the server forbids the cancel', async () => {
    mockCancelOwnOrder.mockRejectedValue(
      new ApiError(403, 'FORBIDDEN', 'chef only'),
    );
    const tree = await renderScreen();

    act(() => {
      tree.root
        .findByProps({ testID: 'cancel-order-ORD-2633' })
        .props.onPress();
    });
    await act(async () => {
      tree.root
        .findByProps({ testID: 'confirm-delete-accept' })
        .props.onPress();
      await flushMicrotasks();
    });

    expect(
      tree.root.findByProps({ testID: 'orders-cancel-notice' }).props.children,
    ).toBe(strings.orders.cancelNotAllowed);
    expect(mockOptimistic).not.toHaveBeenCalled();
  });

  it('does not mark the order cancelled when the server refuses with 409', async () => {
    mockCancelOwnOrder.mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'already accepted'),
    );
    const tree = await renderScreen();

    act(() => {
      tree.root
        .findByProps({ testID: 'cancel-order-ORD-2633' })
        .props.onPress();
    });
    await act(async () => {
      tree.root
        .findByProps({ testID: 'confirm-delete-accept' })
        .props.onPress();
      await flushMicrotasks();
    });

    expect(
      tree.root.findByProps({ testID: 'orders-cancel-notice' }).props.children,
    ).toBe(strings.orders.cancelNotAllowed);
    expect(mockOptimistic).not.toHaveBeenCalled();
  });

  it('shows a cancelled order only on the Cancelled tab, with the badge and no actions', async () => {
    const cancelled: OrderSummary = { ...PLACED, status: 'Cancelled' };
    mockStoredUserOrders = [cancelled];
    mockListOrders.mockResolvedValue({ orders: [cancelled] });
    const tree = await renderScreen();

    expect(() =>
      tree.root.findByProps({ testID: 'order-card-ORD-2633' }),
    ).toThrow();

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-cancelled' }).props.onPress();
    });

    expect(() =>
      tree.root.findByProps({ testID: 'cancel-order-ORD-2633' }),
    ).toThrow();
    expect(
      tree.root.findByProps({ testID: 'reorder-order-ORD-2633' }),
    ).toBeDefined();
    const badge = tree.root.findByProps({ testID: 'order-status-badge' });
    expect(
      badge.findByProps({ children: strings.orders.cancelled }),
    ).toBeDefined();
  });

  it('disables the Cancel order button for an order already being prepared', async () => {
    mockStoredUserOrders = [{ ...PLACED, status: 'Accepted' }];
    mockListOrders.mockResolvedValue({
      orders: [{ ...PLACED, status: 'Accepted' }],
    });
    const tree = await renderScreen();

    expect(
      tree.root.findByProps({ testID: 'cancel-order-ORD-2633' }).props
        .accessibilityState.disabled,
    ).toBe(true);
    expect(
      tree.root.findByProps({ children: strings.orders.accepted }),
    ).toBeDefined();
  });

  it('flips to Preparing and disables the cancel button when the chef accepts in real time', async () => {
    const tree = await renderScreen();

    expect(
      tree.root.findByProps({ testID: 'cancel-order-ORD-2633' }).props
        .accessibilityState.disabled,
    ).toBe(false);

    await act(async () => {
      mockStoredUserOrders = [{ ...PLACED, status: 'Accepted' }];
      mockPushUserOrders?.();
      await flushMicrotasks();
    });

    expect(
      tree.root.findByProps({ children: strings.orders.accepted }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'cancel-order-ORD-2633' }).props
        .accessibilityState.disabled,
    ).toBe(true);
    expect(mockCancelOwnOrder).not.toHaveBeenCalled();
    expect(mockListOrders).toHaveBeenCalledTimes(1);
  });
});
