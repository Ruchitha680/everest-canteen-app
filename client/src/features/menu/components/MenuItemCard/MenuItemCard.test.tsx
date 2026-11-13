import { act } from 'react';
import { StyleSheet } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../../../constants/strings.json';
import { TooltipHostProvider } from '../../../../components/Tooltip/context/TooltipHost';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { getTheme } from '../../../../theme/theme';
import type { MenuItem } from '../../types';
import { formatPrice } from '../../services/menuService';
import { MenuItemCard } from './MenuItemCard';

jest.mock('react-native-reanimated', () =>
  jest.requireActual('react-native-reanimated/mock'),
);

const availableItem: MenuItem = {
  id: 'test-item',
  categoryId: 'breakfast',
  name: 'A very long item name that should gracefully truncate inside the card',
  description:
    'An equally long description that wraps to at most two lines without ever breaking the card layout in any width.',
  price: 42,
  imageUrl: null,
  isAvailable: true,
  minQuantity: null,
};

const unavailableItem: MenuItem = { ...availableItem, isAvailable: false };

async function renderCard(ui: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <TooltipHostProvider>
        <ThemeProvider>{ui}</ThemeProvider>
      </TooltipHostProvider>,
    );
  });
  return tree;
}

describe('MenuItemCard', () => {
  it('renders skeleton image, copy, and price', async () => {
    const tree = await renderCard(
      <MenuItemCard item={availableItem} role="user" />,
    );

    expect(tree.root.findByProps({ testID: 'skeleton-image' })).toBeDefined();
    expect(
      tree.root.findByProps({ children: availableItem.name }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: formatPrice(availableItem.price) }),
    ).toBeDefined();
  });

  it('shows chef action pills only for the chef role', async () => {
    const chefTree = await renderCard(
      <MenuItemCard
        item={availableItem}
        role="chef"
        onEdit={() => {}}
        onHideToggle={() => {}}
        onDelete={() => {}}
      />,
    );
    expect(chefTree.root.findByProps({ testID: `edit-${availableItem.id}` }));
    expect(chefTree.root.findByProps({ name: 'edit-2' })).toBeDefined();
    expect(chefTree.root.findByProps({ testID: `hide-${availableItem.id}` }));
    expect(chefTree.root.findByProps({ testID: `delete-${availableItem.id}` }));

    const userTree = await renderCard(
      <MenuItemCard item={availableItem} role="user" />,
    );
    expect(() =>
      userTree.root.findByProps({ testID: `edit-${availableItem.id}` }),
    ).toThrow();
    expect(() =>
      userTree.root.findByProps({ testID: `delete-${availableItem.id}` }),
    ).toThrow();
  });

  it('keeps the chef transforms on one equal-width row', async () => {
    const tree = await renderCard(
      <MenuItemCard
        item={availableItem}
        role="chef"
        onEdit={() => {}}
        onHideToggle={() => {}}
        onDelete={() => {}}
      />,
    );

    const actions = tree.root.findByProps({ testID: 'chef-actions' });
    expect(StyleSheet.flatten(actions.props.style).flexDirection).toBe('row');

    for (const testID of [
      `edit-${availableItem.id}`,
      `hide-${availableItem.id}`,
      `delete-${availableItem.id}`,
    ]) {
      const button = tree.root.findByProps({ testID });
      const style = StyleSheet.flatten(button.props.style({ pressed: false }));
      expect(style.flex).toBe(1);
      expect(style.minWidth).toBe(0);
    }
  });

  it('gives users a working stepper for available items', async () => {
    let increments = 0;
    const tree = await renderCard(
      <MenuItemCard
        item={availableItem}
        role="user"
        quantity={2}
        onIncrement={() => {
          increments += 1;
        }}
      />,
    );

    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-increment' }).props
        .disabled,
    ).toBe(false);
    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-count' }).props
        .children,
    ).toBe(2);

    await act(async () => {
      tree.root
        .findByProps({ testID: 'quantity-stepper-increment' })
        .props.onPress();
    });
    expect(increments).toBe(1);
  });

  it('shows unavailable items without an image badge and disables their Add button', async () => {
    const tree = await renderCard(
      <MenuItemCard item={unavailableItem} role="user" />,
    );

    expect(
      tree.root.findAllByProps({ testID: 'item-unavailable-badge' }),
    ).toHaveLength(0);
    expect(
      tree.root.findAllByProps({ children: strings.menu.unavailableToday }),
    ).not.toHaveLength(0);

    const add = tree.root.findByProps({
      testID: `add-to-cart-${unavailableItem.id}`,
    });
    expect(add.props.accessibilityState.disabled).toBe(true);
    expect(add.props.onPress).toBeUndefined();
  });

  it('shows a themed Add button instead of the stepper when the cart is empty', async () => {
    const tree = await renderCard(
      <MenuItemCard item={availableItem} role="user" quantity={0} />,
    );

    const add = tree.root.findByProps({
      testID: `add-to-cart-${availableItem.id}`,
    });
    expect(add.props.accessibilityState.disabled).toBe(false);
    expect(
      tree.root.findAllByProps({ testID: 'quantity-stepper' }),
    ).toHaveLength(0);
    expect(
      StyleSheet.flatten(add.props.style({ pressed: false })).backgroundColor,
    ).toBe(getTheme('light').colors.accent);
    expect(
      add.findAllByProps({ children: strings.menu.addToCart }).length,
    ).toBeGreaterThan(0);
  });

  it('keeps the price and action control on one row for every state', async () => {
    const cases = [
      {
        item: availableItem,
        quantity: 0,
        actionTestID: `add-to-cart-${availableItem.id}`,
      },
      { item: availableItem, quantity: 2, actionTestID: 'quantity-stepper' },
      {
        item: unavailableItem,
        quantity: 0,
        actionTestID: `add-to-cart-${unavailableItem.id}`,
      },
    ];

    for (const { item, quantity, actionTestID } of cases) {
      const tree = await renderCard(
        <MenuItemCard item={item} role="user" quantity={quantity} />,
      );
      const footer = tree.root.findByProps({
        testID: `menu-footer-${item.id}`,
      });
      const footerStyle = StyleSheet.flatten(footer.props.style);

      expect(footerStyle.flexDirection).toBe('row');
      expect(footerStyle.justifyContent).toBe('space-between');
      expect(
        footer.findAllByProps({ children: formatPrice(item.price) }).length,
      ).toBeGreaterThan(0);
      expect(
        footer.findAllByProps({ testID: actionTestID }).length,
      ).toBeGreaterThan(0);
    }
  });

  it('shows an unavailable label where the Add button would appear', async () => {
    const tree = await renderCard(
      <MenuItemCard item={unavailableItem} role="user" />,
    );
    const footer = tree.root.findByProps({
      testID: `menu-footer-${unavailableItem.id}`,
    });

    expect(
      footer.findAllByProps({ children: strings.menu.unavailableToday }).length,
    ).toBeGreaterThan(0);
    expect(
      footer.findAllByProps({ children: strings.menu.addToCart }).length,
    ).toBe(0);
  });

  it('adds the item when the empty-state Add button is pressed', async () => {
    let increments = 0;
    const tree = await renderCard(
      <MenuItemCard
        item={availableItem}
        role="user"
        quantity={0}
        onIncrement={() => {
          increments += 1;
        }}
      />,
    );

    await act(async () => {
      tree.root
        .findByProps({ testID: `add-to-cart-${availableItem.id}` })
        .props.onPress();
    });
    expect(increments).toBe(1);
  });

  it('lets the last unit be removed when the item minimum is one', async () => {
    let decrements = 0;
    const minItem: MenuItem = { ...availableItem, minQuantity: 1 };
    const tree = await renderCard(
      <MenuItemCard
        item={minItem}
        role="user"
        quantity={1}
        onDecrement={() => {
          decrements += 1;
        }}
      />,
    );
    const count = tree.root.findByProps({ testID: 'quantity-stepper-count' });
    const dec = tree.root.findByProps({
      testID: 'quantity-stepper-decrement',
    });

    expect(count.props.children).toBe(1);
    expect(dec.props.accessibilityState.disabled).toBe(false);
    expect(typeof dec.props.onPress).toBe('function');

    await act(async () => {
      dec.props.onPress();
    });
    expect(decrements).toBe(1);
  });

  it('lets a minimum-quantity item be decremented back to zero on the menu', async () => {
    let decrements = 0;
    const minItem: MenuItem = { ...availableItem, minQuantity: 2 };
    const tree = await renderCard(
      <MenuItemCard
        item={minItem}
        role="user"
        quantity={2}
        onDecrement={() => {
          decrements += 1;
        }}
      />,
    );

    const dec = tree.root.findByProps({
      testID: 'quantity-stepper-decrement',
    });

    expect(dec.props.disabled).toBe(false);
    expect(dec.props.accessibilityState.disabled).toBe(false);
    expect(typeof dec.props.onPress).toBe('function');

    await act(async () => {
      dec.props.onPress();
    });
    expect(decrements).toBe(1);
  });

  it('shows the Add button at zero for a minimum-quantity item', async () => {
    const minItem: MenuItem = { ...availableItem, minQuantity: 2 };
    const tree = await renderCard(
      <MenuItemCard item={minItem} role="user" quantity={0} />,
    );

    const add = tree.root.findByProps({
      testID: `add-to-cart-${minItem.id}`,
    });

    expect(add.props.accessibilityState.disabled).toBe(false);
    expect(typeof add.props.onPress).toBe('function');
  });

  it('disables the increment button at the item max without showing the max tooltip', async () => {
    const boundedItem: MenuItem = {
      ...availableItem,
      maxQuantity: 20,
    };
    const tree = await renderCard(
      <MenuItemCard item={boundedItem} role="user" quantity={20} />,
    );

    const inc = tree.root.findByProps({
      testID: 'quantity-stepper-increment',
    });
    expect(inc.props.accessibilityState.disabled).toBe(true);
    expect(inc.props.onPress).toBeUndefined();

    await act(async () => {
      tree.root
        .findByProps({ testID: 'quantity-stepper-increment-tooltip-trigger' })
        .props.onPressIn();
    });
    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-increment-tooltip-bubble',
      }),
    ).toThrow();
  });

  it('shows full names and descriptions without line limits', async () => {
    const tree = await renderCard(
      <MenuItemCard item={availableItem} role="user" />,
    );

    expect(
      tree.root.findByProps({ children: availableItem.name }).props
        .numberOfLines,
    ).toBeUndefined();
    expect(
      tree.root.findByProps({ children: availableItem.description }).props
        .numberOfLines,
    ).toBeUndefined();
  });

  it('labels the chef pill as Unavailable when the item is unavailable', async () => {
    const tree = await renderCard(
      <MenuItemCard item={unavailableItem} role="chef" />,
    );

    const pill = tree.root.findByProps({ testID: `hide-${availableItem.id}` });
    expect(
      pill.findAllByProps({ children: strings.menu.hideItem }).length,
    ).toBeGreaterThan(0);
  });

  it('mutes unavailable content without an image badge in both themes', async () => {
    for (const scheme of ['light', 'dark'] as const) {
      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderer.create(
          <ThemeProvider colorScheme={scheme}>
            <MenuItemCard item={unavailableItem} role="chef" />
          </ThemeProvider>,
        );
      });

      const mutedNodes = tree.root.findAll(
        (node) =>
          Array.isArray(node.props.style) &&
          node.props.style.some((entry) => entry?.opacity === 0.55),
      );
      expect(mutedNodes.length).toBeGreaterThan(0);
      expect(
        tree.root.findAllByProps({ testID: 'item-unavailable-badge' }),
      ).toHaveLength(0);
    }
  });

  it('renders available cards unmuted and badge-free in both themes', async () => {
    for (const scheme of ['light', 'dark'] as const) {
      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderer.create(
          <ThemeProvider colorScheme={scheme}>
            <MenuItemCard item={availableItem} role="chef" />
          </ThemeProvider>,
        );
      });

      const mutedNodes = tree.root.findAll(
        (node) =>
          Array.isArray(node.props.style) &&
          node.props.style.some((entry) => entry?.opacity === 0.55),
      );
      expect(mutedNodes).toHaveLength(0);
      expect(() =>
        tree.root.findByProps({ testID: 'item-unavailable-badge' }),
      ).toThrow();
      const pill = tree.root.findByProps({
        testID: `hide-${availableItem.id}`,
      });
      expect(
        pill.findAllByProps({ children: strings.menu.showItem }).length,
      ).toBeGreaterThan(0);
    }
  });

  describe('row animations', () => {
    it.each(['chef', 'user'] as const)(
      'uses no layout animation on the %s card so a tab reveal never slides it',
      async (role) => {
        const tree = await renderCard(
          <MenuItemCard item={availableItem} role={role} />,
        );

        const layoutNodes = tree.root.findAll(
          (node) =>
            node.props.layout !== undefined && node.props.layout !== null,
        );
        expect(layoutNodes).toHaveLength(0);
      },
    );

    it('renders no entering animation for unavailable dishes', async () => {
      const tree = await renderCard(
        <MenuItemCard item={unavailableItem} role="chef" />,
      );

      const enteringNodes = tree.root.findAll(
        (node) =>
          node.props.entering !== undefined && node.props.entering !== null,
      );
      expect(enteringNodes).toHaveLength(0);
    });

    it('renders no entering animation while the dish is available', async () => {
      const tree = await renderCard(
        <MenuItemCard item={availableItem} role="chef" />,
      );

      const enteringNodes = tree.root.findAll(
        (node) =>
          node.props.entering !== undefined && node.props.entering !== null,
      );
      expect(enteringNodes).toHaveLength(0);
    });
  });
});
