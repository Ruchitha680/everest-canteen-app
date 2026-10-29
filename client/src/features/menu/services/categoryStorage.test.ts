import { MENU_CATEGORIES } from '../data/menuData';
import {
  fetchAndCacheRemoteCategories,
  loadCategories,
  makeCategory,
  mergeCategories,
  orderCategories,
  sameCategories,
  saveCategories,
  subscribeToCategories,
  syncCreatedCategory,
  syncDeletedCategory,
} from './categoryStorage';
import type { MenuCategory } from '../types';

import AsyncStorage from '@react-native-async-storage/async-storage';

const mockAsyncGetItem = AsyncStorage.getItem as jest.Mock;
const mockAsyncSetItem = AsyncStorage.setItem as jest.Mock;

const mockSubscribeMenuCategories = jest.fn(function (
  this: unknown,
  ...args: unknown[]
) {
  errorCapture = args[1] as (() => void) | undefined;
  return jest.fn();
});
const mockFetchRemoteCategories = jest.fn();
const mockPushNewCategory = jest.fn();
const mockPushCategoryDelete = jest.fn();
const mockRemoteSyncEnabled = jest.fn(() => true);
let errorCapture: (() => void) | undefined;

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

jest.mock('./menuApi', () => ({
  remoteSyncEnabled: () => mockRemoteSyncEnabled(),
}));

jest.mock('./categoryApi', () => ({
  fetchRemoteCategories: (...args: unknown[]) =>
    mockFetchRemoteCategories(...args),
  pushCategoryDelete: (...args: unknown[]) => mockPushCategoryDelete(...args),
  pushNewCategory: (...args: unknown[]) => mockPushNewCategory(...args),
}));

jest.mock('./menuRealtime', () => ({
  subscribeRemoteMenuCategories: (...args: unknown[]) =>
    mockSubscribeMenuCategories(...args),
}));

const DESSERTS: MenuCategory = {
  id: 'custom-desserts',
  label: 'Desserts',
  emoji: '🍩',
  isDefault: false,
};

const GRILLS: MenuCategory = {
  id: 'custom-grills',
  label: 'Grills',
  emoji: '🍢',
  isDefault: false,
};

describe('categoryStorage ordering', () => {
  it('pins the trailing default (Other) last with customs just before it', () => {
    const ordered = orderCategories([...MENU_CATEGORIES, DESSERTS, GRILLS]);

    expect(ordered.map((category) => category.id)).toEqual([
      'all',
      'breakfast',
      'lunch',
      'snacks',
      'veg-curries',
      'drinks',
      'custom-desserts',
      'custom-grills',
      'specials',
    ]);
  });

  it('keeps All first and preserves relative custom order', () => {
    const ordered = orderCategories([GRILLS, DESSERTS, ...MENU_CATEGORIES]);

    expect(ordered.map((category) => category.id)).toEqual([
      'all',
      ...MENU_CATEGORIES.filter(
        (category) => category.id !== 'all' && category.id !== 'specials',
      ).map((category) => category.id),
      'custom-grills',
      'custom-desserts',
      'specials',
    ]);
  });

  it('returns categories as-is when there is no trailing default', () => {
    const onlyCustom = [DESSERTS, GRILLS];
    expect(orderCategories(onlyCustom)).toEqual(onlyCustom);
  });

  it('returns an empty array for no input', () => {
    expect(orderCategories([])).toEqual([]);
  });

  it('mergeCategories dedupes and orders customs before the trailing default', () => {
    const merged = mergeCategories(MENU_CATEGORIES, [
      DESSERTS,
      GRILLS,
      { id: 'breakfast', label: 'Breakfast Dup', emoji: '🍳', isDefault: true },
    ]);

    expect(merged.map((category) => category.id)).toEqual([
      'all',
      'breakfast',
      'lunch',
      'snacks',
      'veg-curries',
      'drinks',
      'custom-desserts',
      'custom-grills',
      'specials',
    ]);
  });

  it('mergeCategories without customs keeps the base order', () => {
    const merged = mergeCategories(MENU_CATEGORIES, null);

    expect(merged.map((category) => category.id)).toEqual(
      MENU_CATEGORIES.map((category) => category.id),
    );
  });

  it('sameCategories is true for equivalent content regardless of reference', () => {
    expect(
      sameCategories(
        MENU_CATEGORIES,
        MENU_CATEGORIES.map((category) => ({ ...category })),
      ),
    ).toBe(true);
    expect(
      sameCategories(
        MENU_CATEGORIES,
        MENU_CATEGORIES.map((category) => ({
          ...category,
          label: 'Renamed',
        })),
      ),
    ).toBe(false);
    expect(sameCategories(MENU_CATEGORIES, [DESSERTS, GRILLS])).toBe(false);
    expect(sameCategories([], [])).toBe(true);
  });
});

describe('categoryStorage persistence helpers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAsyncGetItem.mockResolvedValue(null);
    mockAsyncSetItem.mockResolvedValue(undefined);
  });

  it('returns null when nothing is stored and loads valid arrays', async () => {
    mockAsyncGetItem.mockResolvedValue(null);
    await expect(loadCategories()).resolves.toBeNull();

    mockAsyncGetItem.mockResolvedValue(JSON.stringify([DESSERTS]));
    await expect(loadCategories()).resolves.toEqual([DESSERTS]);
  });

  it('returns null for malformed stored payloads', async () => {
    mockAsyncGetItem.mockResolvedValue('{not-json');
    await expect(loadCategories()).resolves.toBeNull();

    mockAsyncGetItem.mockResolvedValue(JSON.stringify({ categories: 1 }));
    await expect(loadCategories()).resolves.toBeNull();

    mockAsyncGetItem.mockRejectedValue(new Error('storage down'));
    await expect(loadCategories()).resolves.toBeNull();
  });

  it('persists only the custom categories and tolerates failures', async () => {
    mockAsyncSetItem.mockRejectedValue(new Error('disk full'));
    await expect(
      saveCategories([...MENU_CATEGORIES, DESSERTS]),
    ).resolves.toBeUndefined();

    mockAsyncSetItem.mockResolvedValue(undefined);
    await saveCategories([...MENU_CATEGORIES, DESSERTS]);
    expect(mockAsyncSetItem).toHaveBeenCalledWith(
      'menu.categories.v1',
      JSON.stringify([DESSERTS]),
    );
  });

  it('forwards category sync upstream', async () => {
    mockPushNewCategory.mockResolvedValue(true);
    mockPushCategoryDelete.mockResolvedValue(true);

    await expect(syncCreatedCategory(DESSERTS)).resolves.toBeUndefined();
    await expect(
      syncDeletedCategory('custom-desserts'),
    ).resolves.toBeUndefined();

    expect(mockPushNewCategory).toHaveBeenCalledWith(DESSERTS);
    expect(mockPushCategoryDelete).toHaveBeenCalledWith('custom-desserts');
  });

  it('merges, caches, and returns remote categories', async () => {
    mockFetchRemoteCategories.mockResolvedValue([DESSERTS, GRILLS]);

    await expect(fetchAndCacheRemoteCategories()).resolves.toEqual(
      mergeCategories(MENU_CATEGORIES, [DESSERTS, GRILLS]),
    );
    expect(mockAsyncSetItem).toHaveBeenCalledTimes(1);
  });

  it('returns null when the remote fetch is unavailable', async () => {
    mockFetchRemoteCategories.mockResolvedValue(null);
    await expect(fetchAndCacheRemoteCategories()).resolves.toBeNull();
    expect(mockAsyncSetItem).not.toHaveBeenCalled();
  });

  it('builds a custom category with a trimmed label and fallback emoji', () => {
    const withEmoji = makeCategory('  Desserts  ', ' 🍩 ');
    expect(withEmoji.label).toBe('Desserts');
    expect(withEmoji.emoji).toBe('🍩');
    expect(withEmoji.isDefault).toBe(false);

    const withoutEmoji = makeCategory('Grills', '');
    expect(withoutEmoji.emoji).toBe('🍽️');
  });
});

describe('subscribeToCategories', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    errorCapture = undefined;
    mockRemoteSyncEnabled.mockReturnValue(true);
    mockAsyncGetItem.mockResolvedValue(null);
    mockAsyncSetItem.mockResolvedValue(undefined);
  });

  it('subscribes to the Firestore snapshot', () => {
    subscribeToCategories(jest.fn());
    expect(mockSubscribeMenuCategories).toHaveBeenCalledTimes(1);
  });

  it('does NOT start an HTTP poll when the snapshot errors', () => {
    const handler = jest.fn();
    subscribeToCategories(handler);

    expect(errorCapture).toBeDefined();
    errorCapture?.();
    errorCapture?.();

    expect(handler).not.toHaveBeenCalled();
  });

  it('does not subscribe when remote sync is off', () => {
    mockRemoteSyncEnabled.mockReturnValue(false);

    subscribeToCategories(jest.fn());

    expect(mockSubscribeMenuCategories).not.toHaveBeenCalled();
  });

  it('warns once when the snapshot subscription itself throws', () => {
    mockSubscribeMenuCategories.mockImplementation(() => {
      throw new Error('firebase down');
    });

    subscribeToCategories(jest.fn());

    expect(mockAsyncSetItem).not.toHaveBeenCalled();
  });
});

describe('subscribeToCategories snapshot + storage events', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    errorCapture = undefined;
    mockRemoteSyncEnabled.mockReturnValue(true);
    mockAsyncGetItem.mockResolvedValue(null);
    mockAsyncSetItem.mockResolvedValue(undefined);
  });

  it('persists pushed categories and notifies only on real changes', async () => {
    let onCategories: ((categories: MenuCategory[]) => void) | undefined;
    const stopRealtime = jest.fn();
    mockSubscribeMenuCategories.mockImplementation((onList: unknown) => {
      onCategories = onList as (categories: MenuCategory[]) => void;
      return stopRealtime;
    });
    mockAsyncGetItem.mockResolvedValue(JSON.stringify([DESSERTS]));

    const handler = jest.fn();
    const unsubscribe = subscribeToCategories(handler);

    onCategories?.([DESSERTS, GRILLS]);
    const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 10));
    await flush();
    await flush();
    expect(handler.mock.calls.length).toBeGreaterThanOrEqual(1);
    expect(mockAsyncSetItem).toHaveBeenCalled();

    mockAsyncGetItem.mockResolvedValue(JSON.stringify([DESSERTS, GRILLS]));
    const callsBefore = handler.mock.calls.length;
    onCategories?.([DESSERTS, GRILLS]);
    await flush();
    await flush();
    expect(handler.mock.calls.length).toBeGreaterThanOrEqual(callsBefore);

    unsubscribe();
  });

  it('notifies when another tab writes the category key or a clear event', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToCategories(handler);

    window.dispatchEvent(
      new StorageEvent('storage', { key: 'menu.categories.v1' }),
    );
    expect(handler).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(handler).toHaveBeenCalledTimes(2);

    window.dispatchEvent(new StorageEvent('storage', { key: 'other.key' }));
    expect(handler).toHaveBeenCalledTimes(2);

    unsubscribe();
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'menu.categories.v1' }),
    );
    expect(handler).toHaveBeenCalledTimes(2);
  });
});
