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
import { Dimensions, Platform, Text } from 'react-native';
import renderer from 'react-test-renderer';

jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({
    back: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
    navigate: jest.fn(),
    dismissTo: jest.fn(),
    canGoBack: jest.fn(() => true),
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

jest.mock('../../../menu/hooks/useAndroidBackToMenu', () => ({
  useAndroidBackToMenu: jest.fn(),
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
import { darkColors, lightColors } from '../../../../theme/colors';
import { dimensions } from '../../../../theme/dimensions';
import { spacing } from '../../../../theme/spacing';

function SessionRoleSetter() {
  const session = useSession();
  return <Text onPress={() => session.setRole('user')}>role</Text>;
}

function CartItemAdder({ itemId }: { itemId: string }) {
  const { increment } = useCart();
  return <Text onPress={() => increment(itemId)}>{`add-${itemId}`}</Text>;
}

async function renderCheckout(
  colorScheme: 'light' | 'dark' = 'light',
  isCompact = false,
) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme={colorScheme}>
        <SessionProvider>
          <MenuDataProvider>
            <CartProvider>
              <PaymentLockProvider>
                <SessionRoleSetter />
                <CartItemAdder itemId="breakfast-aloo-paratha" />
                <CartItemAdder itemId="snacks-samosa" />
                <CheckoutScreen role="user" isCompact={isCompact} />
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
  for (const itemId of ['breakfast-aloo-paratha', 'snacks-samosa']) {
    const add = tree.root.findByProps({ children: `add-${itemId}` });
    await act(async () => {
      add.props.onPress();
    });
  }
  return tree;
}

function flatStyle(
  node: renderer.ReactTestInstance | null | undefined,
): Record<string, unknown> {
  const style = node?.props?.style;
  if (!style) {
    return {};
  }
  return Array.isArray(style)
    ? Object.assign({}, ...style.filter(Boolean))
    : (style as Record<string, unknown>);
}

function bodyNode(tree: renderer.ReactTestRenderer) {
  return tree.root.findByProps({ testID: 'checkout-screen' });
}

function shellNode(tree: renderer.ReactTestRenderer) {
  return tree.root.findByProps({ testID: 'checkout-shell' });
}

function pressableStyle(
  node: renderer.ReactTestInstance,
): Record<string, unknown> {
  const style = node.props.style;
  const raw = typeof style === 'function' ? style({ pressed: false }) : style;
  if (!raw) {
    return {};
  }
  return Array.isArray(raw)
    ? Object.assign({}, ...raw.filter(Boolean))
    : (raw as Record<string, unknown>);
}

function cartCardStyle(tree: renderer.ReactTestRenderer) {
  const [node] = tree.root.findAllByProps({
    testID: 'cart-product-card-breakfast-aloo-paratha',
  });

  if (!node) {
    throw new Error('cart card not found');
  }

  return flatStyle(node);
}

function expectOutsideScrollingBody(
  tree: renderer.ReactTestRenderer,
  testID: string,
) {
  let node: renderer.ReactTestInstance | null = tree.root.findByProps({
    testID,
  });

  expect(node).toBeDefined();

  while (node) {
    expect(node.props?.testID).not.toBe('checkout-screen');
    expect(flatStyle(node).overflow).not.toBe('hidden');
    node = node.parent;
  }
}

describe('CheckoutScreen responsive layout and theming', () => {
  it('lets the shell span the full page width', async () => {
    const tree = await renderCheckout();

    const style = flatStyle(shellNode(tree)!);
    expect(style.width).toBe('100%');
    expect(style.maxWidth).toBeUndefined();
    expect(style.alignSelf).toBeUndefined();
    expect(style.paddingHorizontal).toBeUndefined();
  });

  it('spans the full width while keeping the body gutter when the palette is dark', async () => {
    const tree = await renderCheckout('dark');

    const header = flatStyle(
      tree.root.findByProps({ testID: 'checkout-header' }),
    );
    expect(header.width).toBe('100%');
    expect(header.maxWidth).toBeUndefined();

    const inner = flatStyle(
      tree.root.findByProps({ testID: 'checkout-header-inner' }),
    );
    expect(inner.maxWidth).toBe(dimensions.menuCardMaxWidth);
    expect(inner.paddingHorizontal).toBe(spacing.xl);
  });

  it('keeps the header content aligned with the body cards', async () => {
    const tree = await renderCheckout();

    const headerInner = flatStyle(
      tree.root.findByProps({ testID: 'checkout-header-inner' }),
    );

    for (const testID of ['checkout-content-inner', 'place-order-footer']) {
      const bar = flatStyle(tree.root.findByProps({ testID }));
      expect(headerInner.maxWidth).toBe(bar.maxWidth);
      expect(headerInner.paddingHorizontal).toBe(bar.paddingHorizontal);
    }
  });

  it('still sizes the Place Order button on a narrow viewport', async () => {
    const tree = await renderCheckout('light', true);

    expect(
      pressableStyle(tree.root.findByProps({ testID: 'place-order-button' })),
    ).toEqual(
      expect.objectContaining({ height: 64, minHeight: 64, borderRadius: 18 }),
    );
  });

  it('pins the Place Order bar outside the scrolling body so it cannot scroll away', async () => {
    const tree = await renderCheckout();

    expectOutsideScrollingBody(tree, 'place-order-footer');
  });

  it('pins the header outside the scrolling body so it cannot scroll away', async () => {
    const tree = await renderCheckout();

    expectOutsideScrollingBody(tree, 'checkout-header');
  });

  it('gives the header the same content width as the cart and Place Order content', async () => {
    const tree = await renderCheckout();

    const header = flatStyle(
      tree.root.findByProps({ testID: 'checkout-header' }),
    );
    expect(header.width).toBe('100%');
    expect(header.maxWidth).toBeUndefined();

    const headerInner = flatStyle(
      tree.root.findByProps({ testID: 'checkout-header-inner' }),
    );

    for (const testID of ['checkout-content-inner', 'place-order-footer']) {
      const bar = flatStyle(tree.root.findByProps({ testID }));
      expect(headerInner.maxWidth).toBe(bar.maxWidth);
      expect(headerInner.alignSelf).toBe(bar.alignSelf);
      expect(headerInner.width).toBe(bar.width);
      expect(headerInner.paddingHorizontal).toBe(bar.paddingHorizontal);
    }

    const body = flatStyle(bodyNode(tree)!);
    expect(body.maxWidth).toBeUndefined();
    expect(body.alignSelf).toBeUndefined();
    expect(body.width).toBeUndefined();
    expect(body.paddingHorizontal).toBeUndefined();
  });

  it('lines the Place Order bar up with the content gutters', async () => {
    const tree = await renderCheckout();

    const footer = flatStyle(
      tree.root.findByProps({ testID: 'place-order-footer' }),
    );
    expect(footer.paddingHorizontal).toBe(spacing.xl);
    expect(footer.paddingBottom).toBe(spacing.lg + spacing.sm);
    expect(footer.backgroundColor).toBe(lightColors.card);
    expect(footer.borderTopWidth).toBe(1);
  });

  it('keeps the Place Order footer within the body content on wide web', async () => {
    const originalOS = Platform.OS;
    const originalWindow = Dimensions.get('window');
    Platform.OS = 'web';

    try {
      for (const width of [700, 1200]) {
        act(() => {
          Dimensions.set({ window: { ...originalWindow, width } });
        });
        const tree = await renderCheckout();

        const content = flatStyle(
          tree.root.findByProps({ testID: 'checkout-content-inner' }),
        );
        const footer = flatStyle(
          tree.root.findByProps({ testID: 'place-order-footer' }),
        );
        const bar = flatStyle(
          tree.root.findByProps({ testID: 'place-order-footer-bar' }),
        );

        expect(footer.width).toBe(content.width);
        expect(footer.maxWidth).toBe(content.maxWidth);
        expect(footer.paddingHorizontal).toBe(content.paddingHorizontal);
        expect(footer.backgroundColor).toBeUndefined();
        expect(footer.borderTopWidth).toBeUndefined();
        expect(bar.width).toBe('100%');
        expect(bar.paddingHorizontal).toBe(spacing.lg);
        expect(bar.paddingTop).toBe(spacing.lg);
        expect(bar.paddingBottom).toBe(spacing.lg + spacing.xs);
        expect(bar.backgroundColor).toBe(lightColors.card);
        expect(bar.borderTopWidth).toBe(1);
        expect(
          tree.root.findByProps({ testID: 'place-order-amount' }),
        ).toBeDefined();
        expect(
          tree.root.findByProps({ testID: 'place-order-button' }),
        ).toBeDefined();
        expect(
          pressableStyle(
            tree.root.findByProps({ testID: 'place-order-button' }),
          ),
        ).toEqual(
          expect.objectContaining({
            flex: 1,
            maxWidth: 360,
            height: 56,
            minHeight: 56,
          }),
        );

        act(() => {
          tree.unmount();
        });
      }
    } finally {
      Platform.OS = originalOS;
      act(() => {
        Dimensions.set({ window: originalWindow });
      });
    }
  });

  it('keeps the mobile footer layout on narrow web', async () => {
    const originalOS = Platform.OS;
    const originalWindow = Dimensions.get('window');
    Platform.OS = 'web';
    let tree: renderer.ReactTestRenderer | undefined;

    try {
      act(() => {
        Dimensions.set({ window: { ...originalWindow, width: 390 } });
      });
      tree = await renderCheckout();
      const footer = flatStyle(
        tree.root.findByProps({ testID: 'place-order-footer' }),
      );

      expect(() =>
        tree!.root.findByProps({ testID: 'place-order-footer-bar' }),
      ).toThrow();
      expect(footer.paddingHorizontal).toBe(spacing.lg);
      expect(footer.paddingBottom).toBe(spacing.lg + spacing.sm);
      expect(footer.backgroundColor).toBe(lightColors.card);
      expect(footer.borderTopWidth).toBe(1);
      const buttonHeight = Math.round(64 * (390 / 480));
      expect(
        pressableStyle(tree.root.findByProps({ testID: 'place-order-button' })),
      ).toEqual(
        expect.objectContaining({
          height: buttonHeight,
          minHeight: buttonHeight,
        }),
      );
    } finally {
      if (tree) {
        act(() => {
          tree!.unmount();
        });
      }
      Platform.OS = originalOS;
      act(() => {
        Dimensions.set({ window: originalWindow });
      });
    }
  });

  it('renders every cart line inside the body with no empty or loading branch', async () => {
    const tree = await renderCheckout();

    expect(
      tree.root.findByProps({ testID: 'order-line-breakfast-aloo-paratha' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'order-line-snacks-samosa' }),
    ).toBeDefined();
    expect(() => tree.root.findByProps({ testID: 'checkout-empty' })).toThrow();
    expect(() =>
      tree.root.findByProps({ testID: 'order-processing' }),
    ).toThrow();
  });

  it('drives the cart card and sticky total from the active palette', async () => {
    const light = await renderCheckout('light');
    const dark = await renderCheckout('dark');

    expect(cartCardStyle(light).backgroundColor).toBe(lightColors.card);
    expect(cartCardStyle(dark).backgroundColor).toBe(darkColors.card);
    expect(cartCardStyle(light).backgroundColor).not.toBe(
      cartCardStyle(dark).backgroundColor,
    );

    expect(
      flatStyle(light.root.findByProps({ testID: 'place-order-amount' })).color,
    ).toBe(lightColors.heading);
    expect(
      flatStyle(dark.root.findByProps({ testID: 'place-order-amount' })).color,
    ).toBe(darkColors.heading);
  });

  it('drives the shared header title from the active palette', async () => {
    for (const [colorScheme, colors] of [
      ['light', lightColors],
      ['dark', darkColors],
    ] as const) {
      const tree = await renderCheckout(colorScheme);
      expect(
        tree.root.findByProps({ children: strings.checkout.title }),
      ).toBeDefined();
      const title = tree.root.findAll(
        (node) =>
          typeof node.type === 'string' &&
          node.props?.children === strings.checkout.title,
      )[0]!;
      expect(flatStyle(title).color).toBe(colors.heading);
    }
  });
});
