import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';
import { ApiError } from '../../../services/api/apiClient';
import { addItemToCart } from '../services/cartApi';
import { CartProvider, useCart } from '../context/CartContext';

jest.mock('../services/cartApi', () => ({
  addItemToCart: jest.fn(),
  removeItemFromCart: jest.fn(),
  setCart: jest.fn(),
}));
jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({ currentUser: null }),
}));

const mockAddItemToCart = jest.mocked(addItemToCart);

beforeEach(() => {
  mockAddItemToCart.mockReset();
  mockAddItemToCart.mockImplementation(() =>
    resolveNext({ ok: true, synced: true }),
  );
});

function apiError(code: string, status = 400): ApiError {
  return new ApiError(status, code as never, `failed: ${code}`);
}

function resolveNext<T>(value: T): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), 0);
  });
}

function rejectNext(err: Error): Promise<never> {
  return new Promise((_resolve, reject) => {
    setTimeout(() => reject(err), 0);
  });
}

async function renderStateProbe() {
  let latest!: ReturnType<typeof useCart>;
  function StateProbe() {
    latest = useCart();
    return null;
  }
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <CartProvider>
        <StateProbe />
      </CartProvider>,
    );
    await resolveNext(undefined);
  });
  return {
    state: () => latest,
    async press(itemId = 'item-1') {
      await act(async () => {
        latest.increment(itemId);
      });
      await act(async () => {
        await resolveNext(undefined);
      });
    },
    async longPress() {
      await act(async () => {
        latest.decrement('item-1');
      });
    },
    unmount: () => tree.unmount(),
  };
}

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

describe('CartContext optimistic sync', () => {
  it('keeps the bump when the server confirms the add', async () => {
    mockAddItemToCart.mockImplementation(() =>
      resolveNext({ ok: true, synced: true }),
    );
    const session = await renderStateProbe();

    await session.press();

    expect(session.state().quantityOf('item-1')).toBe(1);
    expect(session.state().errorKey).toBeNull();
  });

  it('skips silently while auth is stubbed (synced:false)', async () => {
    mockAddItemToCart.mockImplementation(() =>
      resolveNext({ ok: true, synced: false }),
    );
    const session = await renderStateProbe();

    await session.press();

    expect(session.state().quantityOf('item-1')).toBe(1);
    expect(session.state().errorKey).toBeNull();
  });

  it.each([
    ['NETWORK', 'network'],
    ['CONFLICT', 'unavailable'],
    ['NOT_FOUND', 'notFound'],
    ['UNAUTHORIZED', 'auth'],
    ['UNKNOWN', 'network'],
    ['INTERNAL', 'network'],
  ])(
    'rolls back the bump and maps %s failures to the %s message',
    async (code, expectedKey) => {
      mockAddItemToCart.mockImplementation(() => rejectNext(apiError(code)));
      const session = await renderStateProbe();

      await session.press();
      await session.press();

      expect(mockAddItemToCart).toHaveBeenCalledTimes(2);
      expect(session.state().quantityOf('item-1')).toBe(0);
      expect(session.state().errorKey).toBe(expectedKey);
    },
  );

  it('dismissError clears the current message', async () => {
    mockAddItemToCart.mockImplementation(() => rejectNext(apiError('NETWORK')));
    const session = await renderStateProbe();

    await session.press();
    expect(session.state().errorKey).toBe('network');

    act(() => {
      session.state().dismissError();
    });
    expect(session.state().errorKey).toBeNull();
  });

  it('never syncs decrements — removing stays a local concern', async () => {
    const session = await renderStateProbe();

    await session.longPress();

    expect(mockAddItemToCart).not.toHaveBeenCalled();
    expect(session.state().quantityOf('item-1')).toBe(0);
  });

  it('rolls back only the failed item, leaving other items untouched', async () => {
    mockAddItemToCart.mockImplementation((itemId: string) =>
      itemId === 'item-1'
        ? resolveNext({ ok: true, synced: true })
        : rejectNext(apiError('NETWORK')),
    );
    const session = await renderStateProbe();

    await session.press('item-1');
    await session.press('item-2');

    expect(session.state().quantityOf('item-1')).toBe(1);
    expect(session.state().quantityOf('item-2')).toBe(0);
    expect(session.state().errorKey).toBe('network');
  });
});
