import { act } from 'react';
import renderer from 'react-test-renderer';
import { Text } from 'react-native';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { CartLine } from '../../types';
import { CustomizeOrderDialog } from '../CustomizeOrderDialog/CustomizeOrderDialog';
import { CartLineRow } from './CartLineRow';

const mockCart = {
  cookingRequest: '',
  setCookingRequest: jest.fn(),
  increment: jest.fn(),
  decrement: jest.fn(),
  remove: jest.fn(),
};

jest.mock('../../../cart/context/CartContext', () => ({
  useCart: () => mockCart,
}));

const ITEM: CartLine = {
  id: 'breakfast-aloo-paratha',
  name: 'Aloo Paratha',
  price: 20,
  imageUrl: null,
  qty: 1,
  minQuantity: null,
  maxQuantity: null,
  isUnavailable: false,
  isBelowMinimum: false,
  requiredMinimum: null,
};

async function renderRow(item: Partial<CartLine> = {}) {
  const line: CartLine = { ...ITEM, ...item };
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <CartLineRow item={line} />
      </ThemeProvider>,
    );
  });
  return tree;
}

function requestTexts(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(Text)
    .flatMap((node) =>
      Array.isArray(node.props.children)
        ? node.props.children
        : [node.props.children],
    )
    .filter((child): child is string => typeof child === 'string');
}

beforeEach(() => {
  mockCart.cookingRequest = '';
  mockCart.setCookingRequest.mockReset();
  mockCart.increment.mockReset();
  mockCart.decrement.mockReset();
  mockCart.remove.mockReset();
});

describe('CartLineRow', () => {
  it('renders the line name and price', async () => {
    const tree = await renderRow();

    expect(tree.root.findByProps({ children: ITEM.name })).toBeDefined();
    expect(
      tree.root.findByProps({ children: `\u20b9${ITEM.price}` }),
    ).toBeDefined();
  });

  it('hides the price for an unavailable line', async () => {
    const tree = await renderRow({ isUnavailable: true });

    expect(tree.root.findByProps({ children: ITEM.name })).toBeDefined();
    expect(
      tree.root.findByProps({
        children: strings.realtimeSync.unavailableBadge,
      }),
    ).toBeDefined();
    expect(() =>
      tree.root.findByProps({ children: `\u20b9${ITEM.price}` }),
    ).toThrow();
  });

  it('offers no per-line cooking request control', async () => {
    const tree = await renderRow();

    expect(() =>
      tree.root.findByProps({ testID: `cart-customize-${ITEM.id}` }),
    ).toThrow();
    expect(tree.root.findAllByType(CustomizeOrderDialog)).toHaveLength(0);
  });

  it('never renders a cooking request label for a single line', async () => {
    const tree = await renderRow();

    expect(requestTexts(tree)).not.toContain(
      strings.orders.cookingRequestLabel,
    );
  });
});
