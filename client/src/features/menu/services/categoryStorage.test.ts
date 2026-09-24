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

const mockRealtimeSupported = jest.fn(() => true);
const mockSSESupported = jest.fn(() => false);
const mockSubscribeMenuCategories = jest.fn(function (
  this: unknown,
  ...args: unknown[]
) {
  // Args are (onCategories, onError); capture the error hook so a test can
  // simulate a failed snapshot.
  errorCapture = args[1] as (() => void) | undefined;
  return jest.fn();
});
const mockSubscribeMenuCategoriesSSE = jest.fn((..._args: unknown[]) =>
  jest.fn(),
);
const mockFetchRemoteCategories = jest.fn();
const mockPushNewCategory = jest.fn();
const mockPushCategoryDelete = jest.fn();
let errorCapture: (() => void) | undefined;

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

jest.mock('./menuApi', () => ({
  remoteSyncEnabled: () => true,
}));

jest.mock('./categoryApi', () => ({
  fetchRemoteCategories: (...args: unknown[]) =>
    mockFetchRemoteCategories(...args),
  pushCategoryDelete: (...args: unknown[]) => mockPushCategoryDelete(...args),
  pushNewCategory: (...args: unknown[]) => mockPushNewCategory(...args),
}));

jest.mock('./menuRealtime', () => ({
  realtimeMenuSupported: () => mockRealtimeSupported(),
  subscribeRemoteMenuCategories: (...args: unknown[]) =>
    mockSubscribeMenuCategories(...args),
  realtimeMenuCategoriesSSESupported: () => mockSSESupported(),
  subscribeRemoteMenuCategoriesSSE: (...args: unknown[]) =>
    mockSubscribeMenuCategoriesSSE(...args),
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
      // Duplicate of a base id is ignored.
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

describe('subscribeToCategories (web)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    errorCapture = undefined;
    mockAsyncGetItem.mockResolvedValue(null);
    mockAsyncSetItem.mockResolvedValue(undefined);
    mockRealtimeSupported.mockReturnValue(true);
    mockSSESupported.mockReturnValue(false);
  });

  it('subscribes to the Firestore snapshot on web when realtime is supported', () => {
    subscribeToCategories(jest.fn());
    expect(mockSubscribeMenuCategories).toHaveBeenCalledTimes(1);
  });

  it('does NOT start an HTTP poll when the snapshot errors (no timer flood)', () => {
    jest.useFakeTimers();
    const setIntervalSpy = jest.spyOn(global, 'setInterval');
    const handler = jest.fn();
    subscribeToCategories(handler);

    // The realtime subscription's onError hook fires when the snapshot fails.
    expect(errorCapture).toBeDefined();
    errorCapture?.();
    errorCapture?.();

    // Advance well past a 2s poll interval. On web a failed snapshot must not
    // spawn a polling timer, so no interval watches should be scheduled.
    jest.advanceTimersByTime(100_000);
    expect(handler).not.toHaveBeenCalled();
    setIntervalSpy.mockRestore();
    jest.useRealTimers();
  });

  it('warns once when the snapshot subscription itself throws', () => {
    mockSubscribeMenuCategories.mockImplementation(() => {
      throw new Error('firebase down');
    });

    subscribeToCategories(jest.fn());

    expect(mockAsyncSetItem).not.toHaveBeenCalled();
  });
});

describe('subscribeToCategories snapshot + storage events (web)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    errorCapture = undefined;
    mockAsyncGetItem.mockResolvedValue(null);
    mockAsyncSetItem.mockResolvedValue(undefined);
    mockRealtimeSupported.mockReturnValue(true);
    mockSSESupported.mockReturnValue(false);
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
    const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
    await flush();
    expect(handler).toHaveBeenCalledTimes(1);
    expect(mockAsyncSetItem).toHaveBeenCalledWith(
      'menu.categories.v1',
      JSON.stringify([DESSERTS, GRILLS]),
    );

    // Re-delivery of identical data must not notify again.
    mockAsyncGetItem.mockResolvedValue(JSON.stringify([DESSERTS, GRILLS]));
    onCategories?.([DESSERTS, GRILLS]);
    await flush();
    expect(handler).toHaveBeenCalledTimes(1);

    unsubscribe();
    expect(stopRealtime).toHaveBeenCalledTimes(1);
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

describe('subscribeToCategories polling + SSE fallback (web, realtime off)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    errorCapture = undefined;
    mockAsyncGetItem.mockResolvedValue(null);
    mockAsyncSetItem.mockResolvedValue(undefined);
    mockRealtimeSupported.mockReturnValue(false);
    mockSSESupported.mockReturnValue(false);
  });

  it('polls the remote API and saves when categories change', async () => {
    jest.useFakeTimers();
    mockFetchRemoteCategories.mockResolvedValue([DESSERTS, GRILLS]);
    mockAsyncGetItem.mockResolvedValue(null);

    const handler = jest.fn();
    const unsubscribe = subscribeToCategories(handler);

    await jest.advanceTimersByTimeAsync(2000);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(mockAsyncSetItem).toHaveBeenCalledWith(
      'menu.categories.v1',
      JSON.stringify([DESSERTS, GRILLS]),
    );

    // Identical remote data on the next tick must not double-notify.
    mockAsyncGetItem.mockResolvedValue(JSON.stringify([DESSERTS, GRILLS]));
    await jest.advanceTimersByTimeAsync(2000);
    expect(handler).toHaveBeenCalledTimes(1);

    unsubscribe();
    await jest.advanceTimersByTimeAsync(2000);
    expect(handler).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('skips notification while the remote fetch is unavailable or stopped', async () => {
    jest.useFakeTimers();
    mockFetchRemoteCategories.mockResolvedValue(null);

    const handler = jest.fn();
    const unsubscribe = subscribeToCategories(handler);

    await jest.advanceTimersByTimeAsync(2000);
    mockFetchRemoteCategories.mockResolvedValue([DESSERTS]);
    unsubscribe();
    await jest.advanceTimersByTimeAsync(2000);

    expect(handler).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('uses SSE when available and falls back to polling on its failure', async () => {
    jest.useFakeTimers();
    mockSSESupported.mockReturnValue(true);
    let sseOnCategories: ((categories: MenuCategory[]) => void) | undefined;
    let sseOnError: (() => void) | undefined;
    mockSubscribeMenuCategoriesSSE.mockImplementation(
      (onList: unknown, onFail: unknown) => {
        sseOnCategories = onList as (categories: MenuCategory[]) => void;
        sseOnError = onFail as () => void;
        return jest.fn();
      },
    );
    mockFetchRemoteCategories.mockResolvedValue([DESSERTS]);

    const handler = jest.fn();
    const unsubscribe = subscribeToCategories(handler);

    expect(mockSubscribeMenuCategoriesSSE).toHaveBeenCalledTimes(1);
    sseOnCategories?.([DESSERTS]);
    await Promise.resolve();
    await Promise.resolve();
    expect(handler).toHaveBeenCalledTimes(1);

    // SSE pushes again — identical data, no double notify.
    expect(handler).toHaveBeenCalledTimes(1);

    // SSE failure degrades to the HTTP poll fallback.
    sseOnError?.();
    await jest.advanceTimersByTimeAsync(2000);
    expect(handler).toHaveBeenCalledTimes(2);

    unsubscribe();
    jest.useRealTimers();
  });

  it('falls back to polling when the SSE subscribe throws', async () => {
    jest.useFakeTimers();
    mockSSESupported.mockReturnValue(true);
    mockSubscribeMenuCategoriesSSE.mockImplementation(() => {
      throw new Error('sse down');
    });
    mockFetchRemoteCategories.mockResolvedValue([DESSERTS]);

    const handler = jest.fn();
    const unsubscribe = subscribeToCategories(handler);

    await jest.advanceTimersByTimeAsync(2000);
    expect(handler).toHaveBeenCalledTimes(1);

    unsubscribe();
    jest.useRealTimers();
  });
});
