import {
  CategoryNotEmptyError,
  __resetInMemoryCategoriesForTests,
  createCategory,
  deleteCategory,
  listCategories,
} from './menuCategoryService';
import {
  __resetInMemoryStoreForTests,
  createMenuItem,
  ValidationError,
} from './menuService';
import { DEFAULT_MENU_CATEGORIES } from '../types/menu';

describe('menuCategoryService', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.MENU_STORE = 'inmemory';
    __resetInMemoryCategoriesForTests();
    __resetInMemoryStoreForTests();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('lists the built-in default categories when nothing is stored', async () => {
    const categories = await listCategories();

    expect(categories.map((category) => category.id)).toEqual(
      DEFAULT_MENU_CATEGORIES.map((category) => category.id),
    );
    expect(categories.every((category) => category.isDefault)).toBe(true);
  });

  it('appends a created custom category after the defaults', async () => {
    const created = await createCategory({ label: 'Desserts' });

    expect(created.id).toMatch(/^custom-/);
    expect(created).toMatchObject({
      label: 'Desserts',
      emoji: '🍽️',
      isDefault: false,
    });

    const categories = await listCategories();
    expect(categories).toHaveLength(DEFAULT_MENU_CATEGORIES.length + 1);
    expect(categories[categories.length - 1]).toMatchObject({
      label: 'Desserts',
      isDefault: false,
    });
  });

  it('uses a custom emoji when provided and falls back otherwise', async () => {
    const withEmoji = await createCategory({ label: 'Grills', emoji: '🍢' });
    expect(withEmoji.emoji).toBe('🍢');

    const blankEmoji = await createCategory({ label: 'Sides', emoji: '   ' });
    expect(blankEmoji.emoji).toBe('🍽️');
  });

  it('rejects an empty label', async () => {
    await expect(createCategory({ label: '   ' })).rejects.toThrow(
      ValidationError,
    );
  });

  it('rejects a duplicate label case-insensitively', async () => {
    await createCategory({ label: 'Desserts' });
    await expect(createCategory({ label: 'desserts' })).rejects.toThrow(
      'a category with this label already exists',
    );
  });

  it('rejects a duplicate of a default label', async () => {
    await expect(createCategory({ label: 'Breakfast' })).rejects.toThrow(
      'a category with this label already exists',
    );
  });

  it('removes a custom category', async () => {
    const created = await createCategory({ label: 'Desserts' });

    await deleteCategory(created.id);

    const categories = await listCategories();
    expect(categories.some((category) => category.id === created.id)).toBe(
      false,
    );
  });

  it('honors a client-supplied custom id and deletes by it', async () => {
    const created = await createCategory({
      id: 'custom-123',
      label: 'Desserts',
    });

    expect(created.id).toBe('custom-123');

    // Delete uses the same stored id the chef holds locally; the doc is
    // removed so the realtime channel reflects it immediately.
    await deleteCategory('custom-123');

    const categories = await listCategories();
    expect(categories.some((category) => category.id === 'custom-123')).toBe(
      false,
    );
  });

  it('ignores a non-custom supplied id and falls back to a fresh one', async () => {
    const created = await createCategory({
      id: 'breakfast',
      label: 'Desserts',
    });

    expect(created.id).toMatch(/^custom-/);
    expect(created.id).not.toBe('breakfast');
  });

  it('refuses to delete a default category', async () => {
    await expect(deleteCategory('breakfast')).rejects.toThrow(
      'default categories cannot be deleted',
    );
  });

  it('returns 404 for an unknown category id', async () => {
    await expect(deleteCategory('nope')).rejects.toThrow(/not found/i);
  });

  it('refuses to delete a category that still has items', async () => {
    const created = await createCategory({ label: 'Desserts' });
    await createMenuItem({
      categoryId: created.id,
      name: 'Gulab Jamun',
      description: 'Sweet dumplings.',
      price: 30,
    });

    await expect(deleteCategory(created.id)).rejects.toThrow(
      CategoryNotEmptyError,
    );

    // Still present after the blocked delete.
    const categories = await listCategories();
    expect(categories.some((category) => category.id === created.id)).toBe(
      true,
    );
  });
});
