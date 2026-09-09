import { randomUUID } from 'node:crypto';
import { getCanteenFirestore } from '../config/firebase';
import {
  DEFAULT_MENU_CATEGORIES,
  type ApiMenuCategory,
  type CreateMenuCategoryRequest,
  type MenuCategoryRecord,
} from '../types/menu';
import {
  MenuItemNotFoundError,
  ValidationError,
  DEFAULT_BRANCH_ID,
  withFirestore,
  listMenuItems,
} from './menuService';
import {
  resolveStoreMode,
  resetInMemoryWarningsForTests,
  warnInMemoryOnce,
} from './storeMode';
import { emitMenuCategoriesChange } from './menuCategoriesEvents';

/**
 * Thrown when a delete is rejected because the category still contains menu
 * items. Distinct from ValidationError so callers can render a targeted
 * message, though both surface as 400 responses.
 */
export class CategoryNotEmptyError extends Error {
  constructor(categoryId: string) {
    super(`Category still has items: ${categoryId}`);
    this.name = 'CategoryNotEmptyError';
  }
}

const COLLECTION_ID = 'menuCategories';

const memoryCategories = new Map<string, MenuCategoryRecord>();

/** Test-only: clears the dev-only in-memory store between scenarios. */
export function __resetInMemoryCategoriesForTests(): void {
  memoryCategories.clear();
  resetInMemoryWarningsForTests();
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new ValidationError(message);
  }
}

function trimmed(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

async function firestoreList(): Promise<MenuCategoryRecord[]> {
  return withFirestore(async () => {
    const snapshot = await getCanteenFirestore()
      .collection(COLLECTION_ID)
      .orderBy('createdAt', 'asc')
      .get();
    return snapshot.docs.map((doc) => doc.data() as MenuCategoryRecord);
  });
}

async function memoryList(): Promise<MenuCategoryRecord[]> {
  warnInMemoryOnce('menuCategoryService');
  return [...memoryCategories.values()].sort(
    (a, b) => a.createdAt - b.createdAt,
  );
}

function stripInternalFields(record: MenuCategoryRecord): ApiMenuCategory {
  return {
    id: record.id,
    label: record.label,
    emoji: record.emoji,
    isDefault: record.isDefault,
  };
}

/**
 * Lists the built-in default categories followed by any custom ones the chef
 * has created. Defaults are always present even before the store is seeded,
 * so a fresh client renders the same six buckets it always has.
 */
export async function listCategories(): Promise<ApiMenuCategory[]> {
  const stored =
    resolveStoreMode() === 'firestore'
      ? await firestoreList()
      : await memoryList();
  const defaultIds = new Set(
    DEFAULT_MENU_CATEGORIES.map((category) => category.id),
  );
  const customs = stored
    .filter((record) => !defaultIds.has(record.id))
    .map(stripInternalFields);
  return [
    ...DEFAULT_MENU_CATEGORIES.map((category) => ({ ...category })),
    ...customs,
  ];
}

export async function createCategory(
  request: CreateMenuCategoryRequest,
): Promise<ApiMenuCategory> {
  const label = trimmed(request.label);
  assert(label !== '', 'label is required');
  assert(label.length <= 30, 'label must be 30 characters or fewer');

  const existing = await listCategories();
  if (
    existing.some(
      (category) => category.label.toLowerCase() === label.toLowerCase(),
    )
  ) {
    throw new ValidationError('a category with this label already exists');
  }

  const emoji =
    typeof request.emoji === 'string' && request.emoji.trim() !== ''
      ? request.emoji.trim()
      : '🍽️';

  const now = Date.now();
  // Honor a client-supplied custom id so the chef's local id and the stored
  // doc id agree (delete then targets the right doc). Fall back to a fresh
  // uuid when absent/malformed so existing callers keep working unchanged.
  const id =
    typeof request.id === 'string' && request.id.trim().startsWith('custom-')
      ? request.id.trim()
      : `custom-${randomUUID()}`;
  const record: MenuCategoryRecord = {
    id,
    label,
    emoji,
    isDefault: false,
    branchId: DEFAULT_BRANCH_ID,
    createdAt: now,
    updatedAt: now,
  };

  if (resolveStoreMode() === 'firestore') {
    await withFirestore(() =>
      getCanteenFirestore()
        .collection(COLLECTION_ID)
        .doc(record.id)
        .set(record),
    );
  } else {
    warnInMemoryOnce('menuCategoryService');
    memoryCategories.set(record.id, record);
  }
  emitMenuCategoriesChange();
  return stripInternalFields(record);
}

export async function deleteCategory(id: string): Promise<void> {
  const target = DEFAULT_MENU_CATEGORIES.find((category) => category.id === id);
  if (target) {
    throw new ValidationError('default categories cannot be deleted');
  }

  if (resolveStoreMode() === 'firestore') {
    await withFirestore(async () => {
      const docRef = getCanteenFirestore().collection(COLLECTION_ID).doc(id);
      const current = await docRef.get();
      if (!current.exists) {
        throw new MenuItemNotFoundError(id);
      }
      const items = await listMenuItems();
      if (items.some((item) => item.categoryId === id)) {
        throw new CategoryNotEmptyError(id);
      }
      await docRef.delete();
    });
    emitMenuCategoriesChange();
    return;
  }

  warnInMemoryOnce('menuCategoryService');
  if (!memoryCategories.has(id)) {
    throw new MenuItemNotFoundError(id);
  }
  const items = await listMenuItems();
  if (items.some((item) => item.categoryId === id)) {
    throw new CategoryNotEmptyError(id);
  }
  memoryCategories.delete(id);
  emitMenuCategoriesChange();
}
