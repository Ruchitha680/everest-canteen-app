import { act } from 'react';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { CartLine } from '../../types';
import { CartOrderCard } from './CartOrderCard';

jest.mock('../CartLineRow/CartLineRow', () => ({
  CartLineRow: ({ item }: { item: { name: string } }) => item.name,
}));

jest.mock('../CartSalesFooter/CartSalesFooter', () => ({
  CartSalesFooter: () => null,
}));

jest.mock('../PlaceOrderButton/PlaceOrderButton', () => ({
  PlaceOrderButton: () => null,
}));

function makeLine(overrides: Partial<CartLine> = {}): CartLine {
  return {
    id: 'line-1',
    name: 'Boiled Egg',
    price: 15,
    imageUrl: null,
    qty: 1,
    minQuantity: null,
    maxQuantity: null,
    isUnavailable: false,
    isBelowMinimum: false,
    requiredMinimum: null,
    ...overrides,
  };
}

async function renderCard(lines: CartLine[]) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <CartOrderCard
          lines={lines}
          totals={{ totalItems: 1, formattedTotal: '15', countLabel: '1 item' }}
          canPlaceOrder
          canteenStatus="open"
          placing={false}
          isCompact={false}
          onPlaceOrder={() => {}}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

function withLayout(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll((node) => node.props.layout !== undefined);
}

function withEntering(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll((node) => node.props.entering !== undefined);
}

function withExiting(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll((node) => node.props.exiting !== undefined);
}

describe('CartOrderCard line animations', () => {
  it('fades a newly added line in instead of popping it in abruptly', async () => {
    const tree = await renderCard([makeLine()]);

    const entering = withEntering(tree);
    expect(entering.length).toBeGreaterThan(0);
    expect(entering[0]!.props.entering).toBeDefined();
  });

  it('fades a removed line out', async () => {
    const tree = await renderCard([
      makeLine({ id: 'line-1' }),
      makeLine({ id: 'line-2', name: 'Idli' }),
    ]);

    const exiting = withExiting(tree);
    expect(exiting.length).toBeGreaterThanOrEqual(2);
    for (const node of exiting) {
      expect(node.props.exiting).toBeDefined();
    }
  });

  it('slides surviving lines into the gap', async () => {
    const tree = await renderCard([
      makeLine({ id: 'line-1' }),
      makeLine({ id: 'line-2', name: 'Idli' }),
      makeLine({ id: 'line-3', name: 'Dosa' }),
    ]);

    const layout = withLayout(tree);
    expect(layout.length).toBeGreaterThanOrEqual(3);
    for (const node of layout) {
      expect(node.props.layout).toBeDefined();
    }
  });

  it('keeps the layout transition off the exiting row so removal does not flicker', async () => {
    const tree = await renderCard([
      makeLine({ id: 'line-1' }),
      makeLine({ id: 'line-2', name: 'Idli' }),
    ]);

    const both = tree.root.findAll(
      (node) =>
        node.props.layout !== undefined && node.props.exiting !== undefined,
    );

    expect(both).toHaveLength(0);
  });
});
