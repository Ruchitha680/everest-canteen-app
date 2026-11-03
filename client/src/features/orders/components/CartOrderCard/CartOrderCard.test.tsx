import { act } from 'react';
import { StyleSheet, View } from 'react-native';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { CartLine } from '../../types';
import { CartLineRow } from '../CartLineRow/CartLineRow';
import { CartOrderCard } from './CartOrderCard';
import { CartRowShell } from './CartRowShell';

const mockRowMounts: Record<string, number> = {};

jest.mock('../CartLineRow/CartLineRow', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    CartLineRow: ({ item }: { item: { id: string; name: string } }) => {
      useEffect(() => {
        mockRowMounts[item.id] = (mockRowMounts[item.id] ?? 0) + 1;
      }, [item.id]);
      return item.name;
    },
  };
});

jest.mock('../CartSalesFooter/CartSalesFooter', () => ({
  CartSalesFooter: () => null,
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
    tree = renderer.create(makeTree(lines));
  });
  return tree;
}

async function updateCard(tree: renderer.ReactTestRenderer, lines: CartLine[]) {
  await act(async () => {
    tree.update(makeTree(lines));
  });
}

function makeTree(lines: CartLine[]) {
  return (
    <ThemeProvider>
      <CartOrderCard
        lines={lines}
        totals={{ totalItems: 1, formattedTotal: '15', countLabel: '1 item' }}
        isCompact={false}
      />
    </ThemeProvider>
  );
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

function cartRows(tree: renderer.ReactTestRenderer, name?: string) {
  return tree.root
    .findAllByType(CartLineRow)
    .filter((node) => name === undefined || node.props.item.name === name);
}

function shellFor(
  tree: renderer.ReactTestRenderer,
  name: string,
): renderer.ReactTestInstance | undefined {
  return tree.root
    .findAllByType(CartRowShell)
    .find((shell) =>
      shell
        .findAllByType(CartLineRow)
        .some((node) => node.props.item.name === name),
    );
}

beforeEach(() => {
  Object.keys(mockRowMounts).forEach((key) => delete mockRowMounts[key]);
});

describe('CartOrderCard product cards', () => {
  it('renders each line in its own bordered card', async () => {
    const tree = await renderCard([
      makeLine({ id: 'line-1' }),
      makeLine({ id: 'line-2', name: 'Idli' }),
    ]);

    const cards = tree.root
      .findAllByType(View)
      .filter(
        (node) =>
          typeof node.props.testID === 'string' &&
          node.props.testID.startsWith('cart-product-card-'),
      );

    expect(cards).toHaveLength(2);
    cards.forEach((card) => {
      expect(card.findAllByType(CartLineRow)).toHaveLength(1);
      const style = StyleSheet.flatten(card.props.style);
      expect(style.backgroundColor).toBeDefined();
      expect(style.borderRadius).toBeGreaterThan(0);
      expect(style.borderWidth).toBeGreaterThan(0);
    });
  });
});

describe('CartOrderCard line animations', () => {
  it('fades a newly added line in instead of popping it in abruptly', async () => {
    const tree = await renderCard([makeLine()]);

    const entering = withEntering(tree);
    expect(entering.length).toBeGreaterThan(0);
    expect(entering[0]!.props.entering).toBeDefined();
  });

  it('keeps a removed line mounted so its image never remounts', async () => {
    const tree = await renderCard([
      makeLine({ id: 'line-1' }),
      makeLine({ id: 'line-2', name: 'Idli' }),
    ]);

    expect(mockRowMounts['line-2']).toBe(1);

    await updateCard(tree, [makeLine({ id: 'line-1' })]);

    expect(cartRows(tree, 'Idli')).toHaveLength(1);
    expect(mockRowMounts['line-2']).toBe(1);
    const after = shellFor(tree, 'Idli');
    expect(after).toBeDefined();
    expect(after!.props.removing).toBe(true);
    expect(
      after!.findAll((node) => node.props.pointerEvents === 'none').length,
    ).toBeGreaterThan(0);
  });

  it('drops the collapsed line once the collapse finishes', async () => {
    jest.useFakeTimers();
    const tree = await renderCard([
      makeLine({ id: 'line-1' }),
      makeLine({ id: 'line-2', name: 'Idli' }),
    ]);

    await updateCard(tree, [makeLine({ id: 'line-1' })]);
    expect(cartRows(tree, 'Idli')).toHaveLength(1);
    expect(shellFor(tree, 'Idli')?.props.removing).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(1000);
    });

    expect(cartRows(tree, 'Idli')).toHaveLength(0);
    expect(shellFor(tree, 'Idli')).toBeUndefined();
    expect(cartRows(tree, 'Boiled Egg')).toHaveLength(1);
    jest.useRealTimers();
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
