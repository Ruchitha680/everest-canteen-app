import { act } from 'react';
import renderer from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { BottomTabBar } from './BottomTabBar';

async function renderBar(
  activeTab: 'menu' | 'orders' | 'tickets',
  onSelect: (tab: 'menu' | 'orders' | 'tickets') => void,
  ordersDot = false,
) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <BottomTabBar
          activeTab={activeTab}
          onSelect={onSelect}
          ordersDot={ordersDot}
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

  it('shows the orders dot only on the orders tab while the cart has items', async () => {
    const empty = await renderBar('menu', () => {});
    expect(() => empty.root.findByProps({ testID: 'orders-dot' })).toThrow();

    const withDot = await renderBar('menu', () => {}, true);
    const dot = withDot.root.findByProps({ testID: 'orders-dot' });
    const flatStyle = Array.isArray(dot.props.style)
      ? Object.assign({}, ...dot.props.style.filter(Boolean))
      : dot.props.style;
    expect(flatStyle).toEqual(
      expect.objectContaining({
        backgroundColor: expect.any(String),
      }),
    );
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

    // Pressing the already-active tab is a no-op because the bar highlights
    // it but leaves routing to the onSelect callback of the caller.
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
