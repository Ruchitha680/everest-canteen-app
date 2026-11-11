import { act } from 'react';
import { StyleSheet } from 'react-native';
import renderer from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { darkColors, lightColors } from '../../../../theme/colors';
import { dimensions } from '../../../../theme/dimensions';
import { fonts } from '../../../../theme/fonts';
import { spacing } from '../../../../theme/spacing';
import { BottomTabBar } from './BottomTabBar';

type TabId = 'menu' | 'orders' | 'tickets';

async function renderBar(
  activeTab: TabId | null,
  onSelect: (tab: TabId) => void,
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

function flatStyle(tree: renderer.ReactTestRenderer, testID: string) {
  return StyleSheet.flatten(tree.root.findByProps({ testID }).props.style);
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

  it('renders the line icon for every tab', async () => {
    const tree = await renderBar('menu', () => {});

    expect(
      tree.root.findByProps({ testID: 'lucide-icon-UtensilsCrossed' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'lucide-icon-ReceiptText' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'lucide-icon-Ticket' }),
    ).toBeDefined();
  });

  it('fills only the active icon container with the accent color', async () => {
    const tree = await renderBar('menu', () => {});

    expect(flatStyle(tree, 'tab-icon-menu').backgroundColor).toBe(
      lightColors.accent,
    );
    expect(flatStyle(tree, 'tab-icon-orders').backgroundColor).toBe(
      lightColors.navIconBg,
    );
    expect(flatStyle(tree, 'tab-icon-tickets').backgroundColor).toBe(
      lightColors.navIconBg,
    );
    const tabStyle = tree.root.findByProps({ testID: 'tab-menu' }).props.style({
      pressed: false,
    });
    expect(StyleSheet.flatten(tabStyle).backgroundColor).toBeUndefined();
  });

  it('uses bold primary text for the active label and muted medium text otherwise', async () => {
    const tree = await renderBar('menu', () => {});

    const activeLabel = flatStyle(tree, 'tab-label-menu');
    const inactiveLabel = flatStyle(tree, 'tab-label-orders');

    expect(activeLabel.color).toBe(lightColors.heading);
    expect(activeLabel.fontFamily).toBe(fonts.bold);
    expect(inactiveLabel.color).toBe(lightColors.muted);
    expect(inactiveLabel.fontFamily).toBe(fonts.medium);
  });

  it('marks the active tab as the current page', async () => {
    const tree = await renderBar('tickets', () => {});

    expect(
      tree.root.findByProps({ testID: 'tab-tickets' }).props['aria-current'],
    ).toBe('page');
    expect(
      tree.root.findByProps({ testID: 'tab-menu' }).props['aria-current'],
    ).toBeUndefined();
  });

  it('exposes the bar as a labelled navigation landmark', async () => {
    const tree = await renderBar('menu', () => {});

    const bar = tree.root.findByProps({ testID: 'bottom-tab-bar' });
    expect(bar.props.role).toBe('navigation');
    expect(bar.props['aria-label']).toBe(strings.menu.navAccessibilityLabel);
  });

  it('shows no active tab when the route is outside the tabs', async () => {
    const tree = await renderBar(null, () => {});

    for (const tab of ['menu', 'orders', 'tickets'] as const) {
      expect(
        tree.root.findByProps({ testID: `tab-${tab}` }).props.accessibilityState
          .selected,
      ).toBe(false);
      expect(
        tree.root.findByProps({ testID: `tab-${tab}` }).props['aria-current'],
      ).toBeUndefined();
      expect(flatStyle(tree, `tab-icon-${tab}`).backgroundColor).toBe(
        lightColors.navIconBg,
      );
      expect(flatStyle(tree, `tab-label-${tab}`).color).toBe(lightColors.muted);
    }
  });

  it('keeps labels on a single line', async () => {
    const tree = await renderBar('menu', () => {});

    for (const tab of ['menu', 'orders', 'tickets'] as const) {
      expect(
        tree.root.findByProps({ testID: `tab-label-${tab}` }).props
          .numberOfLines,
      ).toBe(1);
    }
  });

  it('caps at the same content width and horizontal padding as the header and body', async () => {
    const tree = await renderBar('menu', () => {});

    const bar = flatStyle(tree, 'bottom-tab-bar');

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

    expect(badge.findByProps({ children: '3' })).toBeDefined();
    expect(badge.props.accessibilityLabel).toBe(
      strings.menu.navOrdersBadgeLabel.replace('{count}', '3'),
    );
  });

  it('shows the count through 99 and caps larger visual counts at 99+', async () => {
    for (const [count, visible] of [
      [1, '1'],
      [2, '2'],
      [10, '10'],
      [99, '99'],
      [100, '99+'],
    ] as const) {
      const tree = await renderBar('orders', () => {}, count);
      const badge = tree.root.findByProps({ testID: 'tab-orders-badge' });
      const badgeStyle = StyleSheet.flatten(badge.props.style);

      expect(badge.findByProps({ children: visible })).toBeDefined();
      expect(badgeStyle.flexShrink).toBe(0);
      expect(badge.findByProps({ children: visible }).props.numberOfLines).toBe(
        1,
      );
      expect(badge.props.accessibilityLabel).toBe(
        strings.menu.navOrdersBadgeLabel.replace('{count}', String(count)),
      );
    }
  });

  it('hides the order count when it is zero or missing', async () => {
    for (const ordersCount of [0, undefined] as const) {
      const tree = await renderBar('menu', () => {}, ordersCount);
      expect(() =>
        tree.root.findByProps({ testID: 'tab-orders-badge' }),
      ).toThrow();
    }
  });

  it('uses contrasting badge colors per theme', async () => {
    const light = await renderBar('menu', () => {}, 3, 'light');
    const lightBadge = light.root.findByProps({ testID: 'tab-orders-badge' });
    expect(StyleSheet.flatten(lightBadge.props.style).backgroundColor).toBe(
      lightColors.navBadgeBg,
    );
    expect(
      StyleSheet.flatten(lightBadge.findByProps({ children: '3' }).props.style)
        .color,
    ).toBe(lightColors.navBadgeText);
    expect(StyleSheet.flatten(lightBadge.props.style).boxShadow[0].color).toBe(
      lightColors.navBadgeRing,
    );

    const dark = await renderBar('menu', () => {}, 3, 'dark');
    const darkBadge = dark.root.findByProps({ testID: 'tab-orders-badge' });
    expect(StyleSheet.flatten(darkBadge.props.style).backgroundColor).toBe(
      darkColors.navBadgeBg,
    );
    expect(
      StyleSheet.flatten(darkBadge.findByProps({ children: '3' }).props.style)
        .color,
    ).toBe(darkColors.navBadgeText);
    expect(StyleSheet.flatten(darkBadge.props.style).boxShadow[0].color).toBe(
      darkColors.navBadgeRing,
    );
  });

  it('anchors the badge inside the icon container for active and inactive tabs', async () => {
    const inactive = await renderBar('menu', () => {}, 2);
    const active = await renderBar('orders', () => {}, 2);

    for (const tree of [inactive, active]) {
      const badge = flatStyle(tree, 'tab-orders-badge');
      const icon = flatStyle(tree, 'tab-icon-orders');

      expect(badge.top).toBe(dimensions.bottomTabBarBadgeTopOffset);
      expect(badge.right).toBe(dimensions.bottomTabBarBadgeRightInset);
      expect(badge.top).toBeLessThan(0);
      expect(badge.right).toBeLessThan(dimensions.bottomTabBarBadgeRingWidth);
      expect(icon.position).toBe('relative');
      expect(icon.overflow).toBe('visible');
    }
  });

  it('uses theme-specific active icon and bar border colors', async () => {
    const light = await renderBar('menu', () => {}, 0, 'light');
    expect(flatStyle(light, 'bottom-tab-bar').borderTopColor).toBe(
      lightColors.navBorder,
    );

    const dark = await renderBar('menu', () => {}, 0, 'dark');
    expect(flatStyle(dark, 'bottom-tab-bar').borderTopColor).toBe(
      darkColors.navBorder,
    );
    expect(flatStyle(dark, 'tab-icon-menu').backgroundColor).toBe(
      darkColors.accent,
    );
  });

  it('reports tab presses for routing', async () => {
    let selected: TabId | null = null;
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

  it('disables every tab while the payment lock is active', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider colorScheme="light">
          <BottomTabBar activeTab="menu" onSelect={() => {}} disabled />
        </ThemeProvider>,
      );
    });

    for (const tab of ['menu', 'orders', 'tickets'] as const) {
      const node = tree.root.findByProps({ testID: `tab-${tab}` });
      expect(node.props.accessibilityState.disabled).toBe(true);
      expect(node.props.onPress).toBeUndefined();
    }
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
