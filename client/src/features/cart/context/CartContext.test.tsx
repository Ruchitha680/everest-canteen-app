import { act, StrictMode } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';
import { ApiError } from '../../../services/api/apiClient';
import { addItemToCart, getCart, setCart } from '../services/cartApi';
import {
  loadCartQuantities,
  saveCartQuantities,
  clearCartQuantities,
  loadCookingRequest,
  saveCookingRequest,
} from '../services/cartStorage';
import { CartProvider, useCart } from '../context/CartContext';

jest.mock('../services/cartApi', () => ({
  addItemToCart: jest.fn(),
  getCart: jest.fn(),
  removeCartItemLocally: jest
    .fn()
    .mockResolvedValue({ ok: true, synced: false }),
  setCart: jest.fn(),
}));

let mockFirebaseCurrentUser: unknown = null;
jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({ currentUser: mockFirebaseCurrentUser }),
}));
jest.mock('../services/cartStorage', () => ({
  loadCartQuantities: jest.fn(),
  saveCartQuantities: jest.fn(),
  clearCartQuantities: jest.fn(),
  isValidCartQuantities: jest.fn(),
  loadCookingRequest: jest.fn(),
  saveCookingRequest: jest.fn(),
  subscribeToCartStorage: jest.fn(() => jest.fn()),
}));

const mockLoadCart = jest.mocked(loadCartQuantities);
const mockSaveCart = jest.mocked(saveCartQuantities);
const mockClearCart = jest.mocked(clearCartQuantities);
const mockLoadRequest = jest.mocked(loadCookingRequest);
const mockSaveRequest = jest.mocked(saveCookingRequest);

let mockSessionUid: string | null = null;

jest.mock('../../auth/context/SessionContext', () => ({
  useSession: () => ({
    user: mockSessionUid
      ? { uid: mockSessionUid, email: 'test@test.com' }
      : null,
    uid: mockSessionUid,
    role: null,
    isLoading: false,
    isAuthenticated: mockSessionUid !== null,
    sessionEndedReason: null,
    setRole: jest.fn(),
    getIdToken: jest.fn(),
    clearSession: jest.fn(),
    dismissSessionEndedNotice: jest.fn(),
    retryRestore: jest.fn(),
  }),
}));

const mockAddItemToCart = jest.mocked(addItemToCart);
const mockGetCart = jest.mocked(getCart);
const mockSetCart = jest.mocked(setCart);

beforeEach(() => {
  jest.useFakeTimers();
  mockAddItemToCart.mockReset();
  mockAddItemToCart.mockImplementation(() =>
    resolveNext({ ok: true, synced: true }),
  );
  mockGetCart.mockReset();
  mockGetCart.mockResolvedValue(null);
  mockSetCart.mockReset();
  mockSetCart.mockResolvedValue({ ok: true, synced: true } as never);
  mockFirebaseCurrentUser = null;
  mockLoadCart.mockReset();
  mockLoadCart.mockResolvedValue({});
  mockSaveCart.mockReset();
  mockSaveCart.mockResolvedValue(undefined);
  mockClearCart.mockReset();
  mockClearCart.mockResolvedValue(undefined);
  mockLoadRequest.mockReset();
  mockLoadRequest.mockResolvedValue('');
  mockSaveRequest.mockReset();
  mockSaveRequest.mockResolvedValue(undefined);
  mockSessionUid = null;
});

afterEach(() => {
  jest.useRealTimers();
});

function apiError(code: string, status = 400): ApiError {
  return new ApiError(status, code as never, `failed: ${code}`);
}

function resolveNext<T>(value: T): Promise<T> {
  return Promise.resolve(value);
}

function rejectNext(err: Error): Promise<never> {
  return Promise.reject(err);
}

async function flushDebounce() {
  await act(async () => {
    jest.advanceTimersByTime(350);
    await Promise.resolve();
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

async function renderStateProbe(strict = false) {
  let latest!: ReturnType<typeof useCart>;
  function StateProbe() {
    latest = useCart();
    return null;
  }
  const renderTree = () => {
    const content = (
      <CartProvider>
        <StateProbe />
      </CartProvider>
    );
    return strict ? <StrictMode>{content}</StrictMode> : content;
  };
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(renderTree());
    jest.runAllTimers();
    await Promise.resolve();
  });
  return {
    state: () => latest,
    async press(itemId = 'item-1') {
      await act(async () => {
        latest.increment(itemId);
      });
      await act(async () => {
        jest.runAllTimers();
        await Promise.resolve();
      });
    },
    async longPress() {
      await act(async () => {
        latest.decrement('item-1');
      });
    },
    async rerender() {
      await act(async () => {
        tree.update(renderTree());
        jest.runAllTimers();
        await Promise.resolve();
      });
    },
    unmount: async () => {
      await act(async () => {
        tree.unmount();
      });
    },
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

describe('CartContext replace', () => {
  it('replaces the whole cart with the given quantities', async () => {
    const probe = await renderStateProbe();

    await act(async () => {
      probe.state().replace({ 'item-a': 2, 'item-b': 1 });
    });
    await act(async () => {
      jest.runAllTimers();
      await Promise.resolve();
    });

    expect(probe.state().quantities).toEqual({ 'item-a': 2, 'item-b': 1 });
  });

  it('drops empty ids and clamps invalid quantities', async () => {
    const probe = await renderStateProbe();

    await act(async () => {
      probe
        .state()
        .replace({ '': 1, 'item-a': 0, 'item-b': -3, 'item-c': 2.7 });
    });
    await act(async () => {
      jest.runAllTimers();
      await Promise.resolve();
    });

    expect(probe.state().quantities).toEqual({ 'item-c': 2 });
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

describe('CartContext minQuantity', () => {
  it('jumps to minQuantity on first increment when qty is 0', async () => {
    mockLoadCart.mockResolvedValue({});

    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });

    await act(async () => {
      latest.increment('item-1', 3);
    });

    expect(latest.quantityOf('item-1')).toBe(3);
  });

  it('increments by 1 when qty is already above 0', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 3 });

    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });

    await act(async () => {
      latest.increment('item-1', 2);
    });

    expect(latest.quantityOf('item-1')).toBe(4);
  });

  it('increments by 1 when minQuantity is null or undefined', async () => {
    mockLoadCart.mockResolvedValue({});

    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });

    await act(async () => {
      latest.increment('item-1');
    });

    expect(latest.quantityOf('item-1')).toBe(1);
  });

  it('increments by 1 when minQuantity is 1', async () => {
    mockLoadCart.mockResolvedValue({});

    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });

    await act(async () => {
      latest.increment('item-1', 1);
    });

    expect(latest.quantityOf('item-1')).toBe(1);
  });

  it('sends minQuantity calls to addItemToCart when jumping', async () => {
    mockLoadCart.mockResolvedValue({});

    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });

    await act(async () => {
      latest.increment('item-1', 2);
    });

    expect(mockAddItemToCart).toHaveBeenCalledTimes(2);
    expect(mockAddItemToCart).toHaveBeenCalledWith('item-1');
  });

  it('clamps increments at the maxQuantity', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 19 });

    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });

    await act(async () => {
      latest.increment('item-1', undefined, 20);
    });

    expect(latest.quantityOf('item-1')).toBe(20);
    expect(mockAddItemToCart).toHaveBeenCalledTimes(1);
  });

  it('stops calling addItemToCart once the maxQuantity is reached', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 20 });

    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });

    await act(async () => {
      latest.increment('item-1', undefined, 20);
    });

    expect(latest.quantityOf('item-1')).toBe(20);
    expect(mockAddItemToCart).toHaveBeenCalledTimes(0);
  });

  it('re-enables increments once the quantity drops below the max', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 19 });

    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });

    await act(async () => {
      latest.increment('item-1', undefined, 20);
    });
    expect(latest.quantityOf('item-1')).toBe(20);

    await act(async () => {
      latest.decrement('item-1');
    });
    expect(latest.quantityOf('item-1')).toBe(19);

    await act(async () => {
      latest.increment('item-1', undefined, 20);
    });
    expect(latest.quantityOf('item-1')).toBe(20);
  });

  it('removes item entirely when decrementing at minQuantity', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 2 });

    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });

    expect(latest.quantityOf('item-1')).toBe(2);

    await act(async () => {
      latest.decrement('item-1', 2);
    });

    expect(latest.quantityOf('item-1')).toBe(0);
    expect(latest.hasItems).toBe(false);
  });

  it('removes item entirely when decrementing below minQuantity', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 2 });

    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });

    await act(async () => {
      latest.decrement('item-1', 5);
    });

    expect(latest.quantityOf('item-1')).toBe(0);
    expect(latest.hasItems).toBe(false);
  });

  it('decrements normally when above minQuantity', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 5 });

    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });

    await act(async () => {
      latest.decrement('item-1', 2);
    });

    expect(latest.quantityOf('item-1')).toBe(4);
  });

  it('decrements by 1 when minQuantity is not provided', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 2 });

    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });

    await act(async () => {
      latest.decrement('item-1');
    });

    expect(latest.quantityOf('item-1')).toBe(1);
  });
});

describe('CartContext hydration', () => {
  it('restores quantities from storage on mount', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 3, 'item-2': 1 });

    const session = await renderStateProbe();

    expect(mockLoadCart).toHaveBeenCalledWith(null);
    expect(session.state().quantityOf('item-1')).toBe(3);
    expect(session.state().quantityOf('item-2')).toBe(1);
  });

  it('starts with empty cart when storage is empty', async () => {
    mockLoadCart.mockResolvedValue({});

    const session = await renderStateProbe();

    expect(session.state().quantityOf('item-1')).toBe(0);
    expect(session.state().hasItems).toBe(false);
  });

  it('starts with empty cart when storage returns invalid data', async () => {
    mockLoadCart.mockResolvedValue({});

    const session = await renderStateProbe();

    expect(session.state().hasItems).toBe(false);
  });

  it('reads uid from session context for storage key', async () => {
    mockSessionUid = 'user-abc';
    mockLoadCart.mockResolvedValue({});

    await renderStateProbe();

    expect(mockLoadCart).toHaveBeenCalledWith('user-abc');
  });

  it('uses guest key when no user session', async () => {
    mockSessionUid = null;
    mockLoadCart.mockResolvedValue({});

    await renderStateProbe();

    expect(mockLoadCart).toHaveBeenCalledWith(null);
  });
});

describe('CartContext server restore', () => {
  function serverCart(items: Array<{ itemId: string; qty: number }>) {
    return {
      items: items.map((entry) => ({
        ...entry,
        name: entry.itemId,
        unitPrice: 1,
      })),
      updatedAt: 1755937200000,
    };
  }

  it('never fetches the server for a guest session', async () => {
    mockSessionUid = null;
    mockLoadCart.mockResolvedValue({ 'item-1': 1 });

    await renderStateProbe();

    expect(mockGetCart).not.toHaveBeenCalled();
  });

  it('adopts the exact server cart over local items when authenticated', async () => {
    mockSessionUid = 'user-1';
    mockLoadCart.mockResolvedValue({ 'local-only': 2 });
    mockGetCart.mockResolvedValue(
      serverCart([{ itemId: 'server-only', qty: 5 }]),
    );

    const session = await renderStateProbe();

    expect(mockGetCart).toHaveBeenCalledTimes(1);
    expect(session.state().quantityOf('server-only')).toBe(5);
    expect(session.state().quantityOf('local-only')).toBe(0);
  });

  it('keeps the device-local cart when the server has no cart yet', async () => {
    mockSessionUid = 'user-1';
    mockLoadCart.mockResolvedValue({ 'local-only': 2 });
    mockGetCart.mockResolvedValue(null);

    const session = await renderStateProbe();

    expect(session.state().quantityOf('local-only')).toBe(2);
  });

  it('adopts the empty server cart (remove-all) over stale local leftovers', async () => {
    mockSessionUid = 'user-1';
    mockLoadCart.mockResolvedValue({ 'local-only': 2 });
    mockGetCart.mockResolvedValue(serverCart([]));

    const session = await renderStateProbe();

    expect(session.state().quantityOf('local-only')).toBe(0);
    expect(session.state().hasItems).toBe(false);
  });

  it('keeps the device-local cart when the server restore fails', async () => {
    mockSessionUid = 'user-1';
    mockLoadCart.mockResolvedValue({ 'local-only': 2 });
    mockGetCart.mockRejectedValue(new Error('fetch failed'));

    const session = await renderStateProbe();

    expect(session.state().quantityOf('local-only')).toBe(2);
  });

  it('hydrates the server cart under StrictMode', async () => {
    mockSessionUid = 'user-1';
    mockLoadCart.mockResolvedValue({ 'local-only': 2 });
    mockGetCart.mockResolvedValue(
      serverCart([{ itemId: 'server-only', qty: 5 }]),
    );

    const session = await renderStateProbe(true);

    expect(session.state().hydrated).toBe(true);
    expect(session.state().quantityOf('server-only')).toBe(5);
    expect(session.state().quantityOf('local-only')).toBe(0);

    await session.unmount();
  });

  it('ignores a superseded uid hydration response', async () => {
    mockSessionUid = 'user-a';
    mockLoadCart.mockResolvedValue({});
    const firstRequest = deferred<Awaited<ReturnType<typeof getCart>>>();
    const secondRequest = deferred<Awaited<ReturnType<typeof getCart>>>();
    mockGetCart
      .mockReturnValueOnce(firstRequest.promise)
      .mockReturnValueOnce(secondRequest.promise);

    const session = await renderStateProbe();
    expect(session.state().hydrated).toBe(false);

    mockSessionUid = 'user-b';
    await session.rerender();
    expect(mockGetCart).toHaveBeenCalledTimes(2);

    await act(async () => {
      secondRequest.resolve(serverCart([{ itemId: 'from-b', qty: 2 }]));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(session.state().quantityOf('from-b')).toBe(2);

    await act(async () => {
      firstRequest.resolve(serverCart([{ itemId: 'from-a', qty: 9 }]));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(session.state().quantityOf('from-a')).toBe(0);
    expect(session.state().quantityOf('from-b')).toBe(2);

    await session.unmount();
  });

  it('ignores a hydration response that resolves after unmount', async () => {
    mockSessionUid = 'user-1';
    mockLoadCart.mockResolvedValue({});
    const pending = deferred<Awaited<ReturnType<typeof getCart>>>();
    mockGetCart.mockReturnValue(pending.promise);
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    try {
      const session = await renderStateProbe();
      expect(session.state().hydrated).toBe(false);

      await session.unmount();
      await act(async () => {
        pending.resolve(serverCart([{ itemId: 'late', qty: 1 }]));
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  it('persists the adopted server cart under the user key', async () => {
    mockSessionUid = 'user-1';
    mockLoadCart.mockResolvedValue({ 'local-only': 2 });
    mockGetCart.mockResolvedValue(
      serverCart([{ itemId: 'server-only', qty: 5 }]),
    );

    const session = await renderStateProbe();
    await flushDebounce();

    expect(session.state().quantityOf('server-only')).toBe(5);
    expect(mockSaveCart).toHaveBeenCalledWith('user-1', { 'server-only': 5 });
  });

  it('never mirrors an empty cart over an existing server cart on fresh mount', async () => {
    mockSessionUid = 'user-1';
    mockLoadCart.mockResolvedValue({});
    mockGetCart.mockResolvedValue(
      serverCart([{ itemId: 'prev-device', qty: 3 }]),
    );
    mockFirebaseCurrentUser = { uid: 'user-1' };

    const session = await renderStateProbe();

    expect(session.state().quantityOf('prev-device')).toBe(3);
    expect(mockSetCart).not.toHaveBeenCalled();
  });

  it('mirrors local changes to the server once the session is authenticated', async () => {
    mockSessionUid = 'user-1';
    mockLoadCart.mockResolvedValue({});
    mockGetCart.mockResolvedValue(null);
    mockFirebaseCurrentUser = { uid: 'user-1' };

    const session = await renderStateProbe();
    await session.press('item-1');

    expect(session.state().quantityOf('item-1')).toBe(1);
    expect(mockSetCart).toHaveBeenCalledWith({ 'item-1': 1 });
  });
});

describe('CartContext persistence', () => {
  it('saves quantities to storage on increment', async () => {
    mockLoadCart.mockResolvedValue({});

    const session = await renderStateProbe();
    await session.press('item-1');

    await flushDebounce();

    expect(mockSaveCart).toHaveBeenCalledWith(null, { 'item-1': 1 });
  });

  it('saves quantities to storage on decrement', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 2 });

    const session = await renderStateProbe();
    await act(async () => {
      session.state().decrement('item-1');
    });

    await flushDebounce();

    expect(mockSaveCart).toHaveBeenCalledWith(null, { 'item-1': 1 });
  });

  it('saves quantities to storage on remove', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 2 });

    const session = await renderStateProbe();
    await act(async () => {
      session.state().remove('item-1');
    });

    await flushDebounce();

    expect(mockSaveCart).toHaveBeenCalledWith(null, {});
  });

  it('saves empty cart on reset', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 3 });

    const session = await renderStateProbe();
    await act(async () => {
      session.state().reset();
    });

    await flushDebounce();

    expect(mockSaveCart).toHaveBeenCalledWith(null, {});
  });

  it('saves with user-scoped key when authenticated', async () => {
    mockSessionUid = 'user-xyz';
    mockLoadCart.mockResolvedValue({});

    const session = await renderStateProbe();
    await session.press('item-1');

    await flushDebounce();

    expect(mockSaveCart).toHaveBeenCalledWith('user-xyz', { 'item-1': 1 });
  });

  it('does not save when quantities have not changed', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 1 });

    await renderStateProbe();

    await flushDebounce();

    expect(mockSaveCart).not.toHaveBeenCalled();
  });

  it('after reset + remount, quantities stay empty', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 3 });

    let session = await renderStateProbe();
    expect(session.state().quantityOf('item-1')).toBe(3);

    await act(async () => {
      session.state().reset();
    });
    await flushDebounce();

    expect(mockSaveCart).toHaveBeenCalledWith(null, {});
    await session.unmount();

    mockSaveCart.mockClear();
    mockLoadCart.mockResolvedValue({});

    session = await renderStateProbe();
    expect(mockLoadCart).toHaveBeenCalled();
    expect(session.state().quantityOf('item-1')).toBe(0);
    expect(session.state().hasItems).toBe(false);
  });
});

describe('CartContext cooking request', () => {
  it('stores one order-level request as trimmed text', async () => {
    const session = await renderStateProbe();

    await act(async () => {
      session.state().setCookingRequest('  less spicy  ');
    });

    expect(session.state().cookingRequest).toBe('less spicy');
  });

  it('keeps emoji and interior line breaks intact', async () => {
    const session = await renderStateProbe();

    await act(async () => {
      session.state().setCookingRequest('less spicy 🌶️\nno onions');
    });

    expect(session.state().cookingRequest).toBe('less spicy 🌶️\nno onions');
  });

  it('clears the request when the saved text is empty or whitespace only', async () => {
    const session = await renderStateProbe();

    await act(async () => {
      session.state().setCookingRequest('no onions');
    });
    expect(session.state().cookingRequest).toBe('no onions');

    await act(async () => {
      session.state().setCookingRequest('   ');
    });
    expect(session.state().cookingRequest).toBe('');

    await act(async () => {
      session.state().setCookingRequest('no onions');
    });
    await act(async () => {
      session.state().setCookingRequest('');
    });
    expect(session.state().cookingRequest).toBe('');
  });

  it('keeps the request when an item is removed from the cart', async () => {
    const session = await renderStateProbe();

    await act(async () => {
      session.state().setCookingRequest('less spicy');
      session.state().increment('item-1');
    });
    expect(session.state().cookingRequest).toBe('less spicy');

    await act(async () => {
      session.state().remove('item-1');
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(session.state().cookingRequest).toBe('less spicy');
  });

  it('hydrates the stored order-level request', async () => {
    mockLoadRequest.mockResolvedValue('less spicy');
    mockLoadCart.mockResolvedValue({ 'item-1': 2 });

    const session = await renderStateProbe();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(session.state().cookingRequest).toBe('less spicy');
  });

  it('clears the request on reset()', async () => {
    const session = await renderStateProbe();

    await act(async () => {
      session.state().setCookingRequest('less spicy');
    });
    expect(session.state().cookingRequest).toBe('less spicy');

    await act(async () => {
      session.state().reset();
    });

    expect(session.state().cookingRequest).toBe('');
  });

  it('persists the request under the per-user key', async () => {
    mockSessionUid = 'user-1';
    mockGetCart.mockResolvedValue(null);
    const session = await renderStateProbe();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      session.state().setCookingRequest('less spicy');
    });
    await flushDebounce();

    expect(mockSaveRequest).toHaveBeenCalledWith('user-1', 'less spicy');
  });

  it('saves an empty request after reset()', async () => {
    const session = await renderStateProbe();

    await act(async () => {
      session.state().setCookingRequest('less spicy');
    });
    await flushDebounce();
    mockSaveRequest.mockClear();

    await act(async () => {
      session.state().reset();
    });
    await flushDebounce();

    expect(mockSaveRequest).toHaveBeenCalledWith(null, '');
  });
});

describe('CartContext ordering', () => {
  async function renderProbe() {
    let latest!: ReturnType<typeof useCart>;
    function StateProbe() {
      latest = useCart();
      return null;
    }
    await act(async () => {
      renderer.create(
        <CartProvider>
          <StateProbe />
        </CartProvider>,
      );
    });
    return {
      state: () => latest,
      async increment(itemId: string) {
        await act(async () => {
          latest.increment(itemId);
        });
      },
      async decrement(itemId: string) {
        await act(async () => {
          latest.decrement(itemId);
        });
      },
    };
  }

  beforeEach(() => {
    mockLoadCart.mockResolvedValue({});
  });

  it('places the most recently added item first', async () => {
    const session = await renderProbe();

    await session.increment('item-1');
    await session.increment('item-2');

    expect(Object.keys(session.state().quantities)).toEqual([
      'item-2',
      'item-1',
    ]);
  });

  it('keeps an existing item in place when its quantity increases', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 1, 'item-2': 1 });
    const session = await renderProbe();

    expect(Object.keys(session.state().quantities)).toEqual([
      'item-1',
      'item-2',
    ]);

    await session.increment('item-2');

    expect(Object.keys(session.state().quantities)).toEqual([
      'item-1',
      'item-2',
    ]);
  });

  it('keeps an existing item in place when its quantity decreases', async () => {
    mockLoadCart.mockResolvedValue({ 'item-1': 2, 'item-2': 3 });
    const session = await renderProbe();

    expect(Object.keys(session.state().quantities)).toEqual([
      'item-1',
      'item-2',
    ]);

    await session.decrement('item-2');

    expect(Object.keys(session.state().quantities)).toEqual([
      'item-1',
      'item-2',
    ]);
    expect(session.state().quantities['item-2']).toBe(2);
  });

  it('drops a line from the ordering once it reaches zero', async () => {
    const session = await renderProbe();

    await session.increment('item-1');
    await session.increment('item-2');
    await session.decrement('item-1');

    expect(Object.keys(session.state().quantities)).toEqual(['item-2']);
  });
});
