import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  loadCartQuantities,
  saveCartQuantities,
  clearCartQuantities,
  isValidCartQuantities,
  loadCookingRequest,
  saveCookingRequest,
  subscribeToCartStorage,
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
    mockGetItem.mockResolvedValue(JSON.stringify({ 'item-1': Infinity }));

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

describe('loadCookingRequest', () => {
  it('returns an empty string when nothing is stored', async () => {
    mockGetItem.mockResolvedValue(null);

    await expect(loadCookingRequest('user-1')).resolves.toBe('');
    expect(mockGetItem).toHaveBeenCalledWith('cartCookingRequest:user-1');
  });

  it('returns the stored request', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify('less spicy'));

    await expect(loadCookingRequest('user-1')).resolves.toBe('less spicy');
  });

  it('trims surrounding whitespace on read', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify('  less spicy  '));

    await expect(loadCookingRequest('user-1')).resolves.toBe('less spicy');
  });

  it('preserves emoji and interior line breaks', async () => {
    const value = 'less spicy 🌶️\nno onions';
    mockGetItem.mockResolvedValue(JSON.stringify(value));

    await expect(loadCookingRequest('user-1')).resolves.toBe(value);
  });

  it('returns empty for malformed JSON', async () => {
    mockGetItem.mockResolvedValue('{not-json');

    await expect(loadCookingRequest('user-1')).resolves.toBe('');
  });

  it('returns empty for a non-string stored value', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify({ 'item-1': 'less spicy' }));

    await expect(loadCookingRequest('user-1')).resolves.toBe('');
  });

  it('returns empty for a whitespace-only stored value', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify('   '));

    await expect(loadCookingRequest('user-1')).resolves.toBe('');
  });

  it('returns empty for a stored value over 200 characters', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify('x'.repeat(201)));

    await expect(loadCookingRequest('user-1')).resolves.toBe('');
  });

  it('accepts a stored value of exactly 200 characters', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify('x'.repeat(200)));

    await expect(loadCookingRequest('user-1')).resolves.toBe('x'.repeat(200));
  });

  it('returns empty when AsyncStorage throws', async () => {
    mockGetItem.mockRejectedValue(new Error('storage unavailable'));

    await expect(loadCookingRequest('user-1')).resolves.toBe('');
  });

  it('uses the guest key when userId is null', async () => {
    mockGetItem.mockResolvedValue(null);

    await loadCookingRequest(null);
    expect(mockGetItem).toHaveBeenCalledWith('cartCookingRequest:guest');
  });
});

describe('saveCookingRequest', () => {
  it('writes trimmed JSON under the per-user key', async () => {
    mockSetItem.mockResolvedValue(undefined);

    await saveCookingRequest('user-1', '  less spicy  ');
    expect(mockSetItem).toHaveBeenCalledWith(
      'cartCookingRequest:user-1',
      JSON.stringify('less spicy'),
    );
  });

  it('uses the guest key when userId is null', async () => {
    mockSetItem.mockResolvedValue(undefined);

    await saveCookingRequest(null, 'less spicy');
    expect(mockSetItem).toHaveBeenCalledWith(
      'cartCookingRequest:guest',
      JSON.stringify('less spicy'),
    );
  });

  it('removes the key when clearing to empty', async () => {
    mockRemoveItem.mockResolvedValue(undefined);

    await saveCookingRequest('user-1', '');
    expect(mockRemoveItem).toHaveBeenCalledWith('cartCookingRequest:user-1');
    expect(mockSetItem).not.toHaveBeenCalled();
  });

  it('removes the key for a whitespace-only request', async () => {
    mockRemoveItem.mockResolvedValue(undefined);

    await saveCookingRequest('user-1', '   ');
    expect(mockRemoveItem).toHaveBeenCalledWith('cartCookingRequest:user-1');
  });

  it('removes the key for a request over 200 characters', async () => {
    mockRemoveItem.mockResolvedValue(undefined);

    await saveCookingRequest('user-1', 'x'.repeat(201));
    expect(mockRemoveItem).toHaveBeenCalledWith('cartCookingRequest:user-1');
  });

  it('swallows AsyncStorage errors', async () => {
    mockSetItem.mockRejectedValue(new Error('storage full'));

    await expect(
      saveCookingRequest('user-1', 'less spicy'),
    ).resolves.toBeUndefined();
  });
});

describe('subscribeToCartStorage', () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    Platform.OS = originalOS;
  });

  it('listens to web storage changes for the current user keys', () => {
    Platform.OS = 'web';
    const handler = jest.fn();
    const addSpy = jest.spyOn(window, 'addEventListener');
    const removeSpy = jest.spyOn(window, 'removeEventListener');

    const unsubscribe = subscribeToCartStorage('user-1', handler);

    const storageListener = addSpy.mock.calls.find(
      ([eventName]) => eventName === 'storage',
    )?.[1] as ((event: StorageEvent) => void) | undefined;

    expect(storageListener).toBeDefined();

    storageListener?.({ key: 'cart:user-1' } as StorageEvent);
    storageListener?.({ key: 'cartCookingRequest:user-1' } as StorageEvent);
    storageListener?.({ key: 'cart:other' } as StorageEvent);
    storageListener?.({ key: null } as StorageEvent);

    expect(handler).toHaveBeenCalledTimes(3);

    unsubscribe();

    expect(removeSpy).toHaveBeenCalledWith('storage', storageListener);
  });

  it('returns a no-op outside web', () => {
    Platform.OS = 'ios';
    const handler = jest.fn();
    const addSpy = jest.spyOn(window, 'addEventListener');

    const unsubscribe = subscribeToCartStorage('user-1', handler);
    unsubscribe();

    expect(addSpy).not.toHaveBeenCalledWith('storage', expect.any(Function));
    expect(handler).not.toHaveBeenCalled();
  });
});
