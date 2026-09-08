import { addItemAtomic, getCart, replaceCart } from '../models/cartModel';
import { getMenuItem } from '../models/menuModel';
import {
  addItemToCart,
  CartValidationError,
  getCartForUser,
  MenuItemNotFoundError,
  MenuItemUnavailableError,
  setCart,
} from './cartService';

jest.mock('../models/menuModel', () => ({ getMenuItem: jest.fn() }));
jest.mock('../models/cartModel', () => ({
  addItemAtomic: jest.fn(),
  getCart: jest.fn(),
  replaceCart: jest.fn(),
}));

const mockGetMenuItem = jest.mocked(getMenuItem);
const mockAddItemAtomic = jest.mocked(addItemAtomic);
const mockGetCart = jest.mocked(getCart);
const mockReplaceCart = jest.mocked(replaceCart);

const SAMOSA = {
  id: 'snacks-samosa',
  name: 'Samosa',
  price: 15,
  available: true,
  minQuantity: null,
  categoryId: 'snacks',
};

describe('cartService.addItemToCart', () => {
  beforeEach(() => {
    mockGetMenuItem.mockReset();
    mockAddItemAtomic.mockReset();
  });

  it('rejects blank item ids before touching Firestore', async () => {
    await expect(addItemToCart('user-1', '   ')).rejects.toBeInstanceOf(
      CartValidationError,
    );
    expect(mockGetMenuItem).not.toHaveBeenCalled();
    expect(mockAddItemAtomic).not.toHaveBeenCalled();
  });

  it('rejects non-string item ids as validation errors', async () => {
    await expect(
      addItemToCart('user-1', 42 as unknown as string),
    ).rejects.toBeInstanceOf(CartValidationError);
    expect(mockGetMenuItem).not.toHaveBeenCalled();
  });

  it('maps unknown menu items to MenuItemNotFoundError', async () => {
    mockGetMenuItem.mockResolvedValue(null);

    await expect(addItemToCart('user-1', 'ghost-item')).rejects.toBeInstanceOf(
      MenuItemNotFoundError,
    );
    expect(mockAddItemAtomic).not.toHaveBeenCalled();
  });

  it('maps paused items to MenuItemUnavailableError without touching the cart', async () => {
    mockGetMenuItem.mockResolvedValue({ ...SAMOSA, available: false });

    await expect(
      addItemToCart('user-1', 'snacks-samosa'),
    ).rejects.toBeInstanceOf(MenuItemUnavailableError);
    expect(mockAddItemAtomic).not.toHaveBeenCalled();
  });

  it('stores a snapshot of the item and returns the stored cart', async () => {
    mockGetMenuItem.mockResolvedValue(SAMOSA);
    mockAddItemAtomic.mockResolvedValue({
      items: [
        { itemId: 'snacks-samosa', name: 'Samosa', unitPrice: 15, qty: 3 },
      ],
      updatedAt: 1755937200000,
    });

    const result = await addItemToCart('user-1', ' snacks-samosa ');

    expect(mockAddItemAtomic).toHaveBeenCalledWith('user-1', {
      itemId: 'snacks-samosa',
      name: 'Samosa',
      unitPrice: 15,
    });
    expect(result).toEqual({
      cart: {
        items: [
          { itemId: 'snacks-samosa', name: 'Samosa', unitPrice: 15, qty: 3 },
        ],
        updatedAt: 1755937200000,
      },
    });
  });

  it('propagates unexpected model failures to the caller', async () => {
    mockGetMenuItem.mockResolvedValue(SAMOSA);
    mockAddItemAtomic.mockRejectedValue(new Error('firestore down'));

    await expect(addItemToCart('user-1', 'snacks-samosa')).rejects.toThrow(
      'firestore down',
    );
  });
});

describe('cartService.setCart', () => {
  beforeEach(() => {
    mockGetMenuItem.mockReset();
    mockReplaceCart.mockReset();
    mockReplaceCart.mockImplementation(async (_uid, items) => ({
      items,
      updatedAt: 1_756_000_000_000,
    }));
    process.env.FIRESTORE_EMULATOR_HUB = process.env.FIRESTORE_EMULATOR_HUB;
  });

  it('replaces the cart with validated items and drops zero quantities', async () => {
    mockGetMenuItem.mockImplementation(async (id: string) =>
      id === 'snacks-samosa'
        ? {
            id,
            name: 'Samosa',
            price: 20,
            available: true,
            minQuantity: null,
            categoryId: 'snacks',
          }
        : null,
    );

    const result = await setCart('user-1', [
      { itemId: 'snacks-samosa', qty: 2 },
      { itemId: 'gone-item', qty: 0 },
    ]);

    expect(result.cart.items).toEqual([
      { itemId: 'snacks-samosa', name: 'Samosa', unitPrice: 20, qty: 2 },
    ]);
    expect(mockReplaceCart).toHaveBeenCalledWith('user-1', [
      { itemId: 'snacks-samosa', name: 'Samosa', unitPrice: 20, qty: 2 },
    ]);
  });

  it('accepts an empty list to clear the cart', async () => {
    const result = await setCart('user-1', []);
    expect(result.cart.items).toEqual([]);
    expect(mockReplaceCart).toHaveBeenCalledWith('user-1', []);
  });

  it('rejects a non-list payload', async () => {
    await expect(setCart('user-1', { itemId: 'x' })).rejects.toBeInstanceOf(
      CartValidationError,
    );
  });

  it('rejects entries with missing ids or negative quantities', async () => {
    await expect(
      setCart('user-1', [{ itemId: '', qty: 1 }]),
    ).rejects.toBeInstanceOf(CartValidationError);
    await expect(
      setCart('user-1', [{ itemId: 'snacks-samosa', qty: -1 }]),
    ).rejects.toBeInstanceOf(CartValidationError);
    await expect(
      setCart('user-1', [{ itemId: 'snacks-samosa', qty: 1.5 }]),
    ).rejects.toBeInstanceOf(CartValidationError);
    expect(mockReplaceCart).not.toHaveBeenCalled();
  });

  it('maps unknown items to MenuItemNotFoundError', async () => {
    mockGetMenuItem.mockResolvedValue(null);
    await expect(
      setCart('user-1', [{ itemId: 'nope', qty: 1 }]),
    ).rejects.toBeInstanceOf(MenuItemNotFoundError);
    expect(mockReplaceCart).not.toHaveBeenCalled();
  });

  it('skips unavailable items instead of rejecting the cart', async () => {
    mockGetMenuItem.mockResolvedValue({
      id: 'snacks-samosa',
      name: 'Samosa',
      price: 20,
      available: false,
      minQuantity: null,
      categoryId: 'snacks',
    });
    const result = await setCart('user-1', [
      { itemId: 'snacks-samosa', qty: 1 },
    ]);
    expect(result.cart.items).toEqual([]);
    expect(mockReplaceCart).toHaveBeenCalledWith('user-1', []);
  });
});

describe('cartService.getCartForUser', () => {
  beforeEach(() => {
    mockGetCart.mockReset();
  });

  it('returns the stored cart verbatim when a document exists', async () => {
    mockGetCart.mockResolvedValue({
      items: [
        { itemId: 'snacks-samosa', name: 'Samosa', unitPrice: 15, qty: 3 },
      ],
      updatedAt: 1755937200000,
    });

    const result = await getCartForUser(' user-1 ');

    expect(mockGetCart).toHaveBeenCalledWith('user-1');
    expect(result).toEqual({
      cart: {
        items: [
          { itemId: 'snacks-samosa', name: 'Samosa', unitPrice: 15, qty: 3 },
        ],
        updatedAt: 1755937200000,
      },
    });
  });

  it('returns cart:null when the user has no cart document', async () => {
    mockGetCart.mockResolvedValue(null);

    await expect(getCartForUser('user-1')).resolves.toEqual({ cart: null });
  });

  it('propagates model failures to the caller', async () => {
    mockGetCart.mockRejectedValue(new Error('firestore down'));

    await expect(getCartForUser('user-1')).rejects.toThrow('firestore down');
  });
});
