import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

import { useHasUnavailableInCart } from './useHasUnavailableInCart';
import { CartProvider } from '../context/CartContext';
import { MenuDataProvider } from '../../menu/context/MenuDataContext';

let state = false;

function Probe() {
  state = useHasUnavailableInCart();
  return null;
}

async function mountProbe() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <CartProvider>
        <MenuDataProvider>
          <Probe />
        </MenuDataProvider>
      </CartProvider>,
    );
    await Promise.resolve();
    await Promise.resolve();
  });
  return tree;
}

describe('useHasUnavailableInCart', () => {
  it('returns false when cart is empty', async () => {
    await mountProbe();
    expect(state).toBe(false);
  });
});
