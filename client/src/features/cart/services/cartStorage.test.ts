import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  loadCartQuantities,
  saveCartQuantities,
  clearCartQuantities,
  isValidCartQuantities,
} from './cartStorage';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

const mockGetItem = AsyncStorage.getItem as jest.Mock;
const mockSetItem = AsyncStorage.setItem as jest.Mock;
const mockRemoveItem = AsyncStorage.removeItem as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('isValidCartQuantities', () => {
  it('returns true for a valid empty object', () => {
    expect(isValidCartQuantities({})).toBe(true);
  });

  it('returns true for valid string keys and non-negative integer values', () => {
    expect(isValidCartQuantities({ 'item-1': 3, 'item-2': 0 })).toBe(true);
  });

  it('returns true for float values that are finite and non-negative', () => {
    expect(isValidCartQuantities({ 'item-1': 2.5 })).toBe(true);
  });

  it('returns false for null', () => {
    expect(isValidCartQuantities(null)).toBe(false);
  });

  it('returns false for an array', () => {
    expect(isValidCartQuantities([1, 2, 3])).toBe(false);
  });

  it('returns false for a string', () => {
    expect(isValidCartQuantities('hello')).toBe(false);
  });

  it('returns false when any value is negative', () => {
    expect(isValidCartQuantities({ 'item-1': -1 })).toBe(false);
  });

  it('returns false when any value is Infinity', () => {
    expect(isValidCartQuantities({ 'item-1': Infinity })).toBe(false);
  });

  it('returns false when any value is NaN', () => {
    expect(isValidCartQuantities({ 'item-1': NaN })).toBe(false);
  });

  it('returns false when any value is a string', () => {
    expect(isValidCartQuantities({ 'item-1': 'not_a_number' })).toBe(false);
  });

  it('returns false when any value is a boolean', () => {
    expect(isValidCartQuantities({ 'item-1': true })).toBe(false);
  });

  it('returns false when any value is an object', () => {
    expect(isValidCartQuantities({ 'item-1': {} })).toBe(false);
  });
});

describe('loadCartQuantities', () => {
  it('returns empty object when nothing is stored', async () => {
    mockGetItem.mockResolvedValue(null);

    const result = await loadCartQuantities('user-1');
    expect(result).toStrictEqual({});
    expect(mockGetItem).toHaveBeenCalledWith('cart:user-1');
  });

  it('returns valid quantities when stored JSON is valid', async () => {
    const stored = { 'item-1': 3, 'item-2': 1 };
    mockGetItem.mockResolvedValue(JSON.stringify(stored));

    const result = await loadCartQuantities('user-1');
    expect(result).toStrictEqual(stored);
  });

  it('returns empty object when stored JSON is malformed', async () => {
    mockGetItem.mockResolvedValue('{not-json');

    const result = await loadCartQuantities('user-1');
    expect(result).toStrictEqual({});
  });

  it('returns empty object when stored value is an array', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify([1, 2, 3]));

    const result = await loadCartQuantities('user-1');
    expect(result).toStrictEqual({});
  });

  it('returns empty object when values are wrong type', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify({ 'item-1': 'not_a_number' }));

    const result = await loadCartQuantities('user-1');
    expect(result).toStrictEqual({});
  });

  it('returns empty object when values are negative', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify({ 'item-1': -1 }));

    const result = await loadCartQuantities('user-1');
    expect(result).toStrictEqual({});
  });

  it('returns empty object when values are Infinity', async () => {
    mockGetItem.mockResolvedValue(
      JSON.stringify({ 'item-1': Infinity }),
    );

    const result = await loadCartQuantities('user-1');
    expect(result).toStrictEqual({});
  });

  it('returns empty object when AsyncStorage throws', async () => {
    mockGetItem.mockRejectedValue(new Error('storage unavailable'));

    const result = await loadCartQuantities('user-1');
    expect(result).toStrictEqual({});
  });

  it('uses cart:guest key when userId is null', async () => {
    mockGetItem.mockResolvedValue(null);

    await loadCartQuantities(null);
    expect(mockGetItem).toHaveBeenCalledWith('cart:guest');
  });

  it('uses cart:{uid} key when userId is provided', async () => {
    mockGetItem.mockResolvedValue(null);

    await loadCartQuantities('abc123');
    expect(mockGetItem).toHaveBeenCalledWith('cart:abc123');
  });
});

describe('saveCartQuantities', () => {
  it('writes JSON to AsyncStorage with correct key', async () => {
    mockSetItem.mockResolvedValue(undefined);

    await saveCartQuantities('user-1', { 'item-1': 3 });
    expect(mockSetItem).toHaveBeenCalledWith(
      'cart:user-1',
      JSON.stringify({ 'item-1': 3 }),
    );
  });

  it('uses cart:guest key when userId is null', async () => {
    mockSetItem.mockResolvedValue(undefined);

    await saveCartQuantities(null, { 'item-1': 1 });
    expect(mockSetItem).toHaveBeenCalledWith(
      'cart:guest',
      JSON.stringify({ 'item-1': 1 }),
    );
  });

  it('swallows AsyncStorage errors', async () => {
    mockSetItem.mockRejectedValue(new Error('storage full'));

    await expect(
      saveCartQuantities('user-1', { 'item-1': 1 }),
    ).resolves.toBeUndefined();
  });

  it('writes empty object as empty JSON', async () => {
    mockSetItem.mockResolvedValue(undefined);

    await saveCartQuantities('user-1', {});
    expect(mockSetItem).toHaveBeenCalledWith('cart:user-1', '{}');
  });
});

describe('clearCartQuantities', () => {
  it('removes the AsyncStorage key', async () => {
    mockRemoveItem.mockResolvedValue(undefined);

    await clearCartQuantities('user-1');
    expect(mockRemoveItem).toHaveBeenCalledWith('cart:user-1');
  });

  it('uses cart:guest key when userId is null', async () => {
    mockRemoveItem.mockResolvedValue(undefined);

    await clearCartQuantities(null);
    expect(mockRemoveItem).toHaveBeenCalledWith('cart:guest');
  });

  it('swallows AsyncStorage errors', async () => {
    mockRemoveItem.mockRejectedValue(new Error('storage unavailable'));

    await expect(clearCartQuantities('user-1')).resolves.toBeUndefined();
  });
});
