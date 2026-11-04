import { act } from 'react';
import { StyleSheet } from 'react-native';
import renderer from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { darkColors, lightColors } from '../../../../theme/colors';
import { dimensions } from '../../../../theme/dimensions';
import { spacing } from '../../../../theme/spacing';
import { BottomTabBar } from './BottomTabBar';

async function renderBar(
  activeTab: 'menu' | 'orders' | 'tickets',
  onSelect: (tab: 'menu' | 'orders' | 'tickets') => void,
  ordersCount?: number,
  colorScheme: 'light' | 'dark' = 'light',
) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme={colorScheme}>
        <BottomTabBar
          activeTab={activeTab}
          onSelect={onSelect}
          ordersCount={ordersCount}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('BottomTabBar', () => {
  it('renders the three tabs with the active one selected', async () => {
    const tree = await renderBar('orders', () => {});

    expect(tree.root.findByProps({ testID: 'bottom-tab-bar' })).toBeDefined();
    for (const tab of ['menu', 'orders', 'tickets'] as const) {
      expect(tree.root.findByProps({ testID: `tab-${tab}` })).toBeDefined();
    }

    expect(
      tree.root.findByProps({ testID: 'tab-orders' }).props.accessibilityState
        .selected,
    ).toBe(true);
    expect(
      tree.root.findByProps({ testID: 'tab-menu' }).props.accessibilityState
        .selected,
    ).toBe(false);
  });

  it('highlights only the active tab icon, not its label', async () => {
    const tree = await renderBar('menu', () => {});

    const activeIcon = StyleSheet.flatten(
      tree.root.findByProps({ testID: 'tab-icon-menu' }).props.style,
    );
    const inactiveIcon = StyleSheet.flatten(
      tree.root.findByProps({ testID: 'tab-icon-orders' }).props.style,
    );
    expect(activeIcon.backgroundColor).toBe(lightColors.accent);
    expect(inactiveIcon.backgroundColor).toBeUndefined();

    const activeLabel = StyleSheet.flatten(
      tree.root.findByProps({ testID: 'tab-label-menu' }).props.style,
    );
    const inactiveLabel = StyleSheet.flatten(
      tree.root.findByProps({ testID: 'tab-label-orders' }).props.style,
    );
    expect(activeLabel.color).toBe(lightColors.muted);
    expect(activeLabel.fontFamily).toBe(inactiveLabel.fontFamily);

    const activeTab = StyleSheet.flatten(
      tree.root.findByProps({ testID: 'tab-menu' }).props.style,
    );
    expect(activeTab.backgroundColor).toBeUndefined();
  });

  it('caps at the same content width and horizontal padding as the header and body', async () => {
    const tree = await renderBar('menu', () => {});

    const bar = StyleSheet.flatten(
      tree.root.findByProps({ testID: 'bottom-tab-bar' }).props.style,
    );

    expect(bar.maxWidth).toBe(dimensions.menuCardMaxWidth);
    expect(bar.alignSelf).toBe('center');
    expect(bar.width).toBe('100%');
    expect(bar.paddingHorizontal).toBe(spacing.xl);
  });

  it('never renders a cart indicator on the orders tab', async () => {
    for (const activeTab of ['menu', 'orders', 'tickets'] as const) {
      const tree = await renderBar(activeTab, () => {});
      expect(() => tree.root.findByProps({ testID: 'orders-dot' })).toThrow();
    }
  });

  it('shows the ongoing order count on the orders tab', async () => {
    const tree = await renderBar('menu', () => {}, 3);
    const badge = tree.root.findByProps({ testID: 'tab-orders-badge' });

    expect(badge.findByProps({ children: 3 })).toBeDefined();
  });

  it('hides the order count when it is zero or missing', async () => {
    for (const ordersCount of [0, undefined] as const) {
      const tree = await renderBar('menu', () => {}, ordersCount);
      expect(() =>
        tree.root.findByProps({ testID: 'tab-orders-badge' }),
      ).toThrow();
    }
  });

  it('inverts the order count badge colors per theme', async () => {
    const light = await renderBar('menu', () => {}, 3, 'light');
    const lightBadge = light.root.findByProps({ testID: 'tab-orders-badge' });
    expect(StyleSheet.flatten(lightBadge.props.style).backgroundColor).toBe(
      lightColors.onSplash,
    );
    expect(
      StyleSheet.flatten(lightBadge.findByProps({ children: 3 }).props.style)
        .color,
    ).toBe(lightColors.card);

    const dark = await renderBar('menu', () => {}, 3, 'dark');
    const darkBadge = dark.root.findByProps({ testID: 'tab-orders-badge' });
    expect(StyleSheet.flatten(darkBadge.props.style).backgroundColor).toBe(
      darkColors.onSplash,
    );
    expect(
      StyleSheet.flatten(darkBadge.findByProps({ children: 3 }).props.style)
        .color,
    ).toBe(darkColors.card);
  });

  it('reports tab presses for routing', async () => {
    let selected: 'menu' | 'orders' | 'tickets' | null = null;
    const tree = await renderBar('menu', (tab) => {
      selected = tab;
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'tab-tickets' }).props.onPress();
    });
    expect(selected).toBe('tickets');
    selected = null;
    await act(async () => {
      tree.root.findByProps({ testID: 'tab-menu' }).props.onPress();
    });
    expect(selected).toBe('menu');
  });

  it('labels tabs from the shared strings', async () => {
    const tree = await renderBar('menu', () => {});
    const labels = tree.root
      .findAllByProps({ className: undefined })
      .map((node) => node.props.children)
      .flat()
      .filter((value) => typeof value === 'string');

    expect(labels).toEqual(
      expect.arrayContaining([
        strings.menu.navMenu,
        strings.menu.navOrders,
        strings.menu.navTickets,
      ]),
    );
  });
});
