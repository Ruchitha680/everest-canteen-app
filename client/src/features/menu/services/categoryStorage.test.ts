import { MENU_CATEGORIES } from '../data/menuData';
import {
  mergeCategories,
  orderCategories,
  sameCategories,
} from './categoryStorage';
import type { MenuCategory } from '../types';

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
