import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({ push: mockRouterPush }),
}));

import strings from '../../../../constants/strings.json';
import {
  SessionProvider,
  useSession,
} from '../../../auth/context/SessionContext';
import { CartProvider, useCart } from '../../../cart/context/CartContext';
import { MenuDataProvider } from '../../../menu/context/MenuDataContext';
import { AppHeader } from '../../../menu/components/AppHeader/AppHeader';
import { BottomTabBar } from '../../../menu/components/BottomTabBar/BottomTabBar';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { OrdersScreen } from './OrdersScreen';

const mockRouterPush = jest.fn();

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

function TapToAdd({ itemId }: { itemId: string }) {
  const { increment } = useCart();
  return (
    <Text
      onPress={() => {
        increment(itemId);
      }}
    >
      add
    </Text>
  );
}

async function renderOrders(isCompact = false) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <SessionProvider>
          <MenuDataProvider>
            <CartProvider>
              <SessionRoleSetter />
              <TapToAdd itemId="breakfast-aloo-paratha" />
              <OrdersScreen isCompact={isCompact} />
            </CartProvider>
          </MenuDataProvider>
        </SessionProvider>
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('OrdersScreen', () => {
  it('shows a cart icon and the empty message while the cart is empty', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    expect(
      tree.root.findByProps({ children: strings.orders.title }),
    ).toBeDefined();
    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'orders-empty-icon' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.orders.empty }),
    ).toBeDefined();
  });

  it('lists items with a stepper, unique-item count and grand total', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });
    const add = tree.root.findByProps({ children: 'add' });
    await act(async () => {
      add.props.onPress();
    });
    await act(async () => {
      add.props.onPress();
    });

    expect(
      tree.root.findByProps({ children: strings.orders.title }),
    ).toBeDefined();
    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'cart-stepper-breakfast-aloo-paratha' })
        .props.quantity,
    ).toBe(2);
    expect(
      tree.root.findAllByProps({ children: '₹20' }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findByProps({
        children: `Total · ${strings.orders.itemsCountOne.replace('{count}', '1')}`,
      }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'orders-grand-total' }).props.children,
    ).toBe('₹40');
  });

  it('updates the grand total from the stepper and removes at minimum quantity', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });
    const add = tree.root.findByProps({ children: 'add' });
    await act(async () => {
      add.props.onPress();
    });

    const stepperId = 'cart-stepper-breakfast-aloo-paratha';
    act(() => {
      tree.root
        .findByProps({ testID: `${stepperId}-increment` })
        .props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'orders-grand-total' }).props.children,
    ).toBe('₹40');

    act(() => {
      tree.root
        .findByProps({ testID: `${stepperId}-decrement` })
        .props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'orders-grand-total' }).props.children,
    ).toBe('₹20');

    act(() => {
      tree.root
        .findByProps({ testID: `${stepperId}-decrement` })
        .props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();
  });

  it('removes an item instantly through its cross button', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ children: 'add' }).props.onPress();
    });

    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();

    await act(async () => {
      tree.root
        .findByProps({ testID: 'cart-remove-breakfast-aloo-paratha' })
        .props.onPress();
    });

    expect(tree.root.findByProps({ testID: 'orders-empty' })).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'orders-grand-total' }),
    ).toThrow();
  });

  it('shows the cart dot on desktop nav only while the cart has items', async () => {
    const empty = await renderOrders();
    expect(() => empty.root.findByProps({ testID: 'orders-dot' })).toThrow();

    act(() => {
      empty.root.findByProps({ children: 'role' }).props.onPress();
    });
    await act(async () => {
      empty.root.findByProps({ children: 'add' }).props.onPress();
    });

    const dot = empty.root.findByProps({ testID: 'orders-dot' });
    expect(dot.props.style).toEqual(
      expect.objectContaining({
        backgroundColor: expect.any(String),
      }),
    );

    await act(async () => {
      empty.root
        .findByProps({ testID: 'cart-remove-breakfast-aloo-paratha' })
        .props.onPress();
    });
    expect(() => empty.root.findByProps({ testID: 'orders-dot' })).toThrow();
  });

  it('shows the delivered placeholder only while that tab is active', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });
    const add = tree.root.findByProps({ children: 'add' });
    await act(async () => {
      add.props.onPress();
    });

    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    expect(
      tree.root.findByProps({
        children: strings.orders.deliveredEmpty,
      }),
    ).toBeDefined();
    expect(() => tree.root.findByProps({ children: 'Aloo Paratha' })).toThrow();

    act(() => {
      tree.root.findByProps({ testID: 'status-tab-ongoing' }).props.onPress();
    });
    expect(tree.root.findByProps({ children: 'Aloo Paratha' })).toBeDefined();
  });

  it('routes through the shared header nav pills like the menu screen', async () => {
    const tree = await renderOrders();

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    const header = tree.root.findByType(AppHeader);
    expect(header.props.activeTab).toBe('orders');

    act(() => {
      header.props.onSelectTab('menu');
    });
    expect(mockRouterPush).toHaveBeenCalledWith('/menu');
  });

  it('pins a bottom tab bar on compact screens and routes from it', async () => {
    const tree = await renderOrders(true);

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    const bar = tree.root.findByType(BottomTabBar);
    expect(bar.props.activeTab).toBe('orders');

    act(() => {
      bar.props.onSelect('menu');
    });
    expect(mockRouterPush).toHaveBeenCalledWith('/menu');

    expect(
      tree.root.findByProps({ testID: 'status-tab-ongoing' }),
    ).toBeDefined();
  });

  it('keeps desktop nav pills instead of a bottom tab bar on wide screens', async () => {
    const tree = await renderOrders(false);

    act(() => {
      tree.root.findByProps({ children: 'role' }).props.onPress();
    });

    expect(() => tree.root.findByType(BottomTabBar)).toThrow();
    expect(tree.root.findByProps({ testID: 'desktop-nav' })).toBeDefined();
  });
});
