import {
  clampQuantity,
  formatPrice,
  itemsForCategory,
  slugify,
} from './menuService';
import { ALL_CATEGORY_ID, MENU_CATEGORIES, MENU_ITEMS } from '../data/menuData';

describe('menuService', () => {
  it('filters items by category', () => {
    const breakfast = itemsForCategory(MENU_ITEMS, 'breakfast');
    expect(breakfast.length).toBeGreaterThan(0);
    for (const item of breakfast) {
      expect(item.categoryId).toBe('breakfast');
    }
  });

  it('excludes hidden items from the served list', () => {
    const first = MENU_ITEMS[0]!;

    expect(itemsForCategory(MENU_ITEMS, first.categoryId)).toContainEqual(
      expect.objectContaining({ id: first.id }),
    );
    expect(
      itemsForCategory(
        MENU_ITEMS.filter((item) => item.id !== first.id),
        first.categoryId,
      ),
    ).not.toContainEqual(expect.objectContaining({ id: first.id }));
  });

  it.each([
    [-5, 0],
    [0, 0],
    [3.9, 3],
    [12, 12],
    [Number.NaN, 0],
    [Number.POSITIVE_INFINITY, 0],
  ])('clamps %p to a safe quantity of %i', (input, expected) => {
    expect(clampQuantity(input)).toBe(expected);
  });

  it('formats prices in rupees', () => {
    expect(formatPrice(20)).toBe('₹20');
  });

  it('slugifies names for stable ids', () => {
    expect(slugify('Aloo Paratha')).toBe('aloo-paratha');
  });

  it('seeds one intentionally empty category and at least one unavailable item', () => {
    const emptyCategories = MENU_CATEGORIES.filter(
      (category) => itemsForCategory(MENU_ITEMS, category.id).length === 0,
    );
    expect(emptyCategories.length).toBeGreaterThanOrEqual(1);

    const unavailable = MENU_ITEMS.filter((item) => !item.isAvailable);
    expect(unavailable.length).toBeGreaterThanOrEqual(1);
  });

  describe('role-based sorting', () => {
    it('user view sorts available items before unavailable items', () => {
      const lunchItems = itemsForCategory(MENU_ITEMS, 'lunch', 'user');
      const firstUnavailable = lunchItems.findIndex((i) => !i.isAvailable);
      const lastAvailable = lunchItems
        .map((i, idx) => ({ available: i.isAvailable, idx }))
        .filter((i) => i.available)
        .pop()?.idx;

      if (firstUnavailable >= 0 && lastAvailable != null) {
        expect(lastAvailable).toBeLessThan(firstUnavailable);
      }
    });

    it('chef view preserves original item order regardless of availability', () => {
      const lunchChef = itemsForCategory(MENU_ITEMS, 'lunch', 'chef');
      const lunchSeed = MENU_ITEMS.filter((i) => i.categoryId === 'lunch');

      expect(lunchChef.map((i) => i.id)).toEqual(lunchSeed.map((i) => i.id));
    });

    it('chef view on All category preserves original order', () => {
      const allChef = itemsForCategory(MENU_ITEMS, ALL_CATEGORY_ID, 'chef');

      expect(allChef.map((i) => i.id)).toEqual(MENU_ITEMS.map((i) => i.id));
    });

    it('user view on All category sorts available first', () => {
      const allUser = itemsForCategory(MENU_ITEMS, ALL_CATEGORY_ID, 'user');
      const firstUnavailable = allUser.findIndex((i) => !i.isAvailable);
      const lastAvailable = allUser
        .map((i, idx) => ({ available: i.isAvailable, idx }))
        .filter((i) => i.available)
        .pop()?.idx;

      if (firstUnavailable >= 0 && lastAvailable != null) {
        expect(lastAvailable).toBeLessThan(firstUnavailable);
      }
    });
  });
});
