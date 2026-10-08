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

jest.mock('../../../cart/context/CartContext', () => ({
  useCart: () => ({ cookingRequest: '', setCookingRequest: jest.fn() }),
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
          isCompact={false}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

function withLayout(tree: renderer.ReactTestRenderer) {
  return tree.root
    .findAll((node) => node.props.layout !== undefined)
    .filter((node) => {
      let parent = node.parent;
      while (parent) {
        if (parent.props.layout !== undefined) {
          return false;
        }
        parent = parent.parent;
      }
      return true;
    });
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

  it('uses no layout animation anywhere in the card so a tab reveal never slides content', async () => {
    const tree = await renderCard([
      makeLine({ id: 'line-1' }),
      makeLine({ id: 'line-2', name: 'Idli' }),
      makeLine({
        id: 'line-3',
        name: 'Dosa',
        isBelowMinimum: true,
        requiredMinimum: 2,
      }),
    ]);

    expect(withLayout(tree)).toHaveLength(0);
  });
});
