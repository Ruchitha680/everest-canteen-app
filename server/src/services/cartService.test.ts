import { addItemAtomic } from '../models/cartModel';
import { getMenuItem } from '../models/menuModel';
import {
  addItemToCart,
  CartValidationError,
  MenuItemNotFoundError,
  MenuItemUnavailableError,
} from './cartService';

jest.mock('../models/menuModel', () => ({ getMenuItem: jest.fn() }));
jest.mock('../models/cartModel', () => ({ addItemAtomic: jest.fn() }));

const mockGetMenuItem = jest.mocked(getMenuItem);
const mockAddItemAtomic = jest.mocked(addItemAtomic);

const SAMOSA = {
  id: 'snacks-samosa',
  name: 'Samosa',
  price: 15,
  available: true,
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
