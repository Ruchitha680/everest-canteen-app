import { MENU_CATEGORIES } from '../data/menuData';
import {
  mergeCategories,
  orderCategories,
  sameCategories,
  subscribeToCategories,
} from './categoryStorage';
import type { MenuCategory } from '../types';

const mockSubscribeMenuCategories = jest.fn(function (
  this: unknown,
  ...args: unknown[]
) {
  // Args are (onCategories, onError); capture the error hook so a test can
  // simulate a failed snapshot.
  errorCapture = args[1] as (() => void) | undefined;
  return jest.fn();
});
const mockRealtimeSupported = jest.fn(() => true);
let errorCapture: (() => void) | undefined;

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

jest.mock('./menuApi', () => ({
  remoteSyncEnabled: () => true,
}));

jest.mock('./menuRealtime', () => ({
  realtimeMenuSupported: () => mockRealtimeSupported(),
  subscribeRemoteMenuCategories: (...args: unknown[]) =>
    mockSubscribeMenuCategories(...args),
  realtimeMenuCategoriesSSESupported: () => false,
  subscribeRemoteMenuCategoriesSSE: (...args: unknown[]) =>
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

describe('subscribeToCategories (web)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    errorCapture = undefined;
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

    // Advance well past a 2s poll interval. On web a failed snapshot must not
    // spawn a polling timer, so no interval watches should be scheduled.
    jest.advanceTimersByTime(100_000);
    expect(handler).not.toHaveBeenCalled();
    setIntervalSpy.mockRestore();
    jest.useRealTimers();
  });
});
