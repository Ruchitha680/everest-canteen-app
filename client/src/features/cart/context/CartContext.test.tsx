import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';
import { CartProvider, useCart } from '../context/CartContext';

function Probe({ itemId }: { itemId: string }) {
  const cart = useCart();
  return (
    <Text
      onPress={() => {
        cart.increment(itemId);
      }}
      onLongPress={() => {
        cart.decrement(itemId);
      }}
    >
      {cart.quantityOf(itemId)}
    </Text>
  );
}

async function renderProbe() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <CartProvider>
        <Probe itemId="item-1" />
      </CartProvider>,
    );
  });
  return tree;
}

describe('CartContext', () => {
  it('starts every quantity at zero', async () => {
    const tree = await renderProbe();
    expect(tree.root.findByType(Text).props.children).toBe(0);
  });

  it('increments and decrements through the provider', async () => {
    const tree = await renderProbe();
    const text = tree.root.findByType(Text);

    await act(async () => {
      text.props.onPress();
    });
    await act(async () => {
      text.props.onPress();
    });
    expect(text.props.children).toBe(2);

    await act(async () => {
      text.props.onLongPress();
    });
    expect(text.props.children).toBe(1);
  });

  it('never goes negative under rapid decrement taps', async () => {
    const tree = await renderProbe();
    const text = tree.root.findByType(Text);

    await act(async () => {
      for (let i = 0; i < 10; i += 1) {
        text.props.onLongPress();
        text.props.onLongPress();
        text.props.onLongPress();
      }
    });

    expect(text.props.children).toBe(0);
  });

  it('keeps counts integer-safe during rapid increments', async () => {
    const tree = await renderProbe();
    const text = tree.root.findByType(Text);

    await act(async () => {
      for (let i = 0; i < 25; i += 1) {
        text.props.onPress();
      }
    });

    expect(text.props.children).toBe(25);
    expect(Number.isInteger(text.props.children)).toBe(true);
  });
});
