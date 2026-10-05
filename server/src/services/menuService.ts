import { randomUUID } from 'node:crypto';
import {
  ensureFirebaseAdminApp,
  getCanteenFirestore,
} from '../config/firebase';
import {
  isImplicitInMemory,
  resolveStoreMode,
  resetInMemoryWarningsForTests,
  warnInMemory,
  warnInMemoryOnce,
} from './storeMode';
import type {
  ApiMenuItem,
  CreateMenuItemRequest,
  MenuRecord,
  SeedMenuResponse,
  UpdateMenuItemRequest,
} from '../types/menu';
import { emitMenuItemsChange } from './menuItemsEvents';

export class MenuItemNotFoundError extends Error {
  constructor(id: string) {
    super(`Menu item not found: ${id}`);
    this.name = 'MenuItemNotFoundError';
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class MenuStoreUnavailableError extends Error {
  constructor(detail: string) {
    super(`Menu store unavailable: ${detail}`);
    this.name = 'MenuStoreUnavailableError';
  }
}

const COLLECTION_ID = 'menuItems';
export const DEFAULT_BRANCH_ID = 'everest-hq';
export const DEFAULT_MAX_QUANTITY = 20;

const memoryItems = new Map<string, MenuRecord>();

export function __resetInMemoryStoreForTests(): void {
  memoryItems.clear();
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

/**
 * `imageUrl` is the one field that has to resolve on a *different* device, so
 * it may only hold a remote URL. A `blob:`, `file:` or `data:` URI is
 * meaningful only inside the client that created it: once stored it is a dead
 * link everywhere else, and on web it stops existing the moment that tab
 * reloads.
 *
 * The app's own `/images/...` paths used to be accepted here too, back when the
 * seed photos were bundled in the repository. They no longer exist — spec 017
 * moved every menu photo to Cloud Storage — so a relative path can only be a
 * stale value from before that migration, and rejecting it surfaces the bug
 * instead of storing a permanently broken image.
 */
function assertStorableImageUrl(value: string): void {
  assert(/^https?:\/\//.test(value.trim()), 'imageUrl must be an http(s) URL');
}

export function validateCreateRequest(
  request: Partial<CreateMenuItemRequest>,
): asserts request is CreateMenuItemRequest {
  if (request.id !== undefined) {
    const id = trimmed(request.id);
    assert(id !== '', 'id cannot be empty');
    assert(
      /^custom-[\w-]+$/.test(id),
      'id must start with "custom-" and contain only letters, numbers, dashes, or underscores',
    );
  }
  assert(trimmed(request.categoryId), 'categoryId is required');
  const name = trimmed(request.name);
  assert(name !== '', 'name is required');
  assert(name.length <= 120, 'name must be 120 characters or fewer');
  const description =
    typeof request.description === 'string' ? request.description : '';
  assert(
    description.length <= 500,
    'description must be 500 characters or fewer',
  );
  assert(
    typeof request.price === 'number' &&
      Number.isFinite(request.price) &&
      request.price > 0 &&
      request.price <= 500,
    'price must be greater than 0 and at most 500',
  );
  assert(
    request.imageUrl === undefined ||
      request.imageUrl === null ||
      typeof request.imageUrl === 'string',
    'imageUrl must be null or a string',
  );
  if (typeof request.imageUrl === 'string') {
    assertStorableImageUrl(request.imageUrl);
  }
  assert(
    request.minQuantity === undefined ||
      request.minQuantity === null ||
      (Number.isInteger(request.minQuantity) && request.minQuantity > 0),
    'minQuantity must be null or a positive integer',
  );
  assert(
    request.maxQuantity === undefined ||
      request.maxQuantity === null ||
      (Number.isInteger(request.maxQuantity) && request.maxQuantity > 0),
    'maxQuantity must be null or a positive integer',
  );
}

export function validateUpdateRequest(
  request: UpdateMenuItemRequest,
): UpdateMenuItemRequest {
  const patch: UpdateMenuItemRequest = {};
  if (request.categoryId !== undefined) {
    const categoryId = trimmed(request.categoryId);
    assert(categoryId !== '', 'categoryId cannot be empty');
    patch.categoryId = categoryId;
  }
  if (request.name !== undefined) {
    const name = trimmed(request.name);
    assert(name !== '', 'name cannot be empty');
    assert(name.length <= 120, 'name must be 120 characters or fewer');
    patch.name = name;
  }
  if (request.description !== undefined) {
    assert(
      typeof request.description === 'string' &&
        request.description.length <= 500,
      'description must be 500 characters or fewer',
    );
    patch.description = request.description;
  }
  if (request.price !== undefined) {
    assert(
      typeof request.price === 'number' &&
        Number.isFinite(request.price) &&
        request.price > 0 &&
        request.price <= 500,
      'price must be greater than 0 and at most 500',
    );
    patch.price = request.price;
  }
  if (request.imageUrl !== undefined) {
    assert(
      request.imageUrl === null || typeof request.imageUrl === 'string',
      'imageUrl must be null or a string',
    );
    if (typeof request.imageUrl === 'string') {
      assertStorableImageUrl(request.imageUrl);
    }
    patch.imageUrl = request.imageUrl;
  }
  if (request.isAvailable !== undefined) {
    assert(
      typeof request.isAvailable === 'boolean',
      'isAvailable must be a boolean',
    );
    patch.isAvailable = request.isAvailable;
  }
  if (request.minQuantity !== undefined) {
    assert(
      request.minQuantity === null ||
        (Number.isInteger(request.minQuantity) && request.minQuantity > 0),
      'minQuantity must be null or a positive integer',
    );
    patch.minQuantity = request.minQuantity;
  }
  if (request.maxQuantity !== undefined) {
    assert(
      request.maxQuantity === null ||
        (Number.isInteger(request.maxQuantity) && request.maxQuantity > 0),
      'maxQuantity must be null or a positive integer',
    );
    patch.maxQuantity = request.maxQuantity;
  }
  return patch;
}

function stripInternalFields(record: MenuRecord): ApiMenuItem {
  return {
    id: record.id,
    categoryId: record.categoryId,
    name: record.name,
    description: record.description,
    price: record.price,
    imageUrl: record.imageUrl ?? null,
    isAvailable: record.isAvailable,
    minQuantity: record.minQuantity ?? null,
    // Legacy docs predating the maxQuantity field carry no value; default
    // them to the standard ceiling so the "+" button is always bounded.
    maxQuantity:
      typeof record.maxQuantity === 'number'
        ? record.maxQuantity
        : DEFAULT_MAX_QUANTITY,
  };
}

export async function withFirestore<T>(
  operation: () => Promise<T>,
): Promise<T> {
  try {
    ensureFirebaseAdminApp();
    return await operation();
  } catch (error) {
    if (
      error instanceof ValidationError ||
      error instanceof MenuItemNotFoundError
    ) {
      throw error;
    }
    throw new MenuStoreUnavailableError((error as Error).message);
  }
}

async function firestoreList(): Promise<MenuRecord[]> {
  return withFirestore(async () => {
    const snapshot = await getCanteenFirestore()
      .collection(COLLECTION_ID)
      .orderBy('createdAt', 'asc')
      .get();
    return snapshot.docs.map((doc) => doc.data() as MenuRecord);
  });
}

async function memoryList(): Promise<MenuRecord[]> {
  warnInMemoryOnce('menuService');
  return [...memoryItems.values()].sort((a, b) => a.createdAt - b.createdAt);
}

function ensureDurableMutations(): void {
  if (isImplicitInMemory()) {
    throw new MenuStoreUnavailableError(
      'Firestore is not configured (no FIREBASE_SERVICE_ACCOUNT / ' +
        'FIREBASE_PROJECT_ID / MENU_STORE). Menu writes are disabled to ' +
        'avoid silent data loss; reads still work from memory.',
    );
  }
}

export async function listMenuItems(): Promise<ApiMenuItem[]> {
  const records =
    resolveStoreMode() === 'firestore'
      ? await firestoreList()
      : await memoryList();
  return records.map(stripInternalFields);
}

/**
 * Single-item lookup for callers that need the current record (not a create
 * or a write), such as image upload validation. Returns `null` when the item
 * does not exist rather than throwing, so callers can pick their own
 * not-found behaviour.
 */
export async function findMenuItem(id: string): Promise<ApiMenuItem | null> {
  if (resolveStoreMode() === 'firestore') {
    return withFirestore(async () => {
      const snapshot = await getCanteenFirestore()
        .collection(COLLECTION_ID)
        .doc(id)
        .get();
      return snapshot.exists
        ? stripInternalFields(snapshot.data() as MenuRecord)
        : null;
    });
  }
  const record = memoryItems.get(id);
  return record ? stripInternalFields(record) : null;
}

export async function createMenuItem(
  request: CreateMenuItemRequest,
): Promise<ApiMenuItem> {
  validateCreateRequest(request);
  const now = Date.now();
  const record: MenuRecord = {
    id: request.id ?? `custom-${randomUUID()}`,
    branchId: DEFAULT_BRANCH_ID,
    createdAt: now,
    updatedAt: now,
    name: trimmed(request.name),
    description:
      typeof request.description === 'string' ? request.description : '',
    price: request.price,
    imageUrl: request.imageUrl ?? null,
    isAvailable: true,
    minQuantity: request.minQuantity ?? null,
    maxQuantity: request.maxQuantity ?? null,
    categoryId: trimmed(request.categoryId),
  };

  if (resolveStoreMode() === 'firestore') {
    await withFirestore(() =>
      getCanteenFirestore()
        .collection(COLLECTION_ID)
        .doc(record.id)
        .set(record),
    );
  } else {
    ensureDurableMutations();
    warnInMemory('menuService');
    memoryItems.set(record.id, record);
  }
  emitMenuItemsChange();
  return stripInternalFields(record);
}

export async function updateMenuItem(
  id: string,
  request: UpdateMenuItemRequest,
): Promise<ApiMenuItem> {
  const patch = validateUpdateRequest(request);

  if (resolveStoreMode() === 'firestore') {
    await withFirestore(async () => {
      const docRef = getCanteenFirestore().collection(COLLECTION_ID).doc(id);
      const current = await docRef.get();
      if (!current.exists) {
        throw new MenuItemNotFoundError(id);
      }
      await docRef.set({ ...patch, updatedAt: Date.now() }, { merge: true });
    });
  } else {
    ensureDurableMutations();
    warnInMemory('menuService');
    const current = memoryItems.get(id);
    if (!current) {
      throw new MenuItemNotFoundError(id);
    }
    memoryItems.set(id, { ...current, ...patch, updatedAt: Date.now() });
  }

  const updated =
    resolveStoreMode() === 'firestore'
      ? await withFirestore(async () => {
          const doc = await getCanteenFirestore()
            .collection(COLLECTION_ID)
            .doc(id)
            .get();
          return doc.exists ? (doc.data() as MenuRecord) : undefined;
        })
      : memoryItems.get(id);
  if (!updated) {
    throw new MenuItemNotFoundError(id);
  }
  emitMenuItemsChange();
  return stripInternalFields(updated);
}

export async function deleteMenuItem(id: string): Promise<void> {
  if (resolveStoreMode() === 'firestore') {
    await withFirestore(async () => {
      const docRef = getCanteenFirestore().collection(COLLECTION_ID).doc(id);
      const current = await docRef.get();
      if (!current.exists) {
        throw new MenuItemNotFoundError(id);
      }
      await docRef.delete();
    });
    emitMenuItemsChange();
    return;
  }
  ensureDurableMutations();
  warnInMemory('menuService');
  if (!memoryItems.delete(id)) {
    throw new MenuItemNotFoundError(id);
  }
  emitMenuItemsChange();
}

export async function seedMenuItems(
  items: ApiMenuItem[],
): Promise<SeedMenuResponse> {
  assert(Array.isArray(items), 'items must be an array');

  let added = 0;
  let skipped = 0;

  if (resolveStoreMode() === 'firestore') {
    await withFirestore(async () => {
      const collection = getCanteenFirestore().collection(COLLECTION_ID);
      const baseTime = Date.now();
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index];
        assert(item !== undefined, `items[${index}] is required`);
        assert(trimmed(item.id) !== '', `items[${index}].id is required`);
        validateCreateRequest({
          categoryId: item.categoryId,
          name: item.name,
          description: item.description,
          price: item.price,
          imageUrl: item.imageUrl,
          minQuantity: item.minQuantity,
          maxQuantity: item.maxQuantity,
        });
        const docRef = collection.doc(item.id);
        const exists = (await docRef.get()).exists;
        if (exists) {
          skipped += 1;
          continue;
        }
        await docRef.set({
          ...item,
          imageUrl: item.imageUrl ?? null,
          minQuantity: item.minQuantity ?? null,
          maxQuantity: item.maxQuantity ?? DEFAULT_MAX_QUANTITY,
          isAvailable: item.isAvailable ?? true,
          branchId: DEFAULT_BRANCH_ID,
          createdAt: baseTime + index,
          updatedAt: baseTime + index,
        } satisfies MenuRecord);
        added += 1;
      }
    });
    if (added > 0) {
      emitMenuItemsChange();
    }
    return { added, skipped };
  }

  ensureDurableMutations();
  warnInMemory('menuService');
  const baseTime = Date.now();
  items.forEach((item, index) => {
    assert(item !== undefined, `items[${index}] is required`);
    assert(trimmed(item.id) !== '', `items[${index}].id is required`);
    validateCreateRequest({
      categoryId: item.categoryId,
      name: item.name,
      description: item.description,
      price: item.price,
      imageUrl: item.imageUrl,
      minQuantity: item.minQuantity,
      maxQuantity: item.maxQuantity,
    });
    if (memoryItems.has(item.id)) {
      skipped += 1;
      return;
    }
    memoryItems.set(item.id, {
      ...item,
      imageUrl: item.imageUrl ?? null,
      minQuantity: item.minQuantity ?? null,
      maxQuantity: item.maxQuantity ?? DEFAULT_MAX_QUANTITY,
      isAvailable: item.isAvailable ?? true,
      branchId: DEFAULT_BRANCH_ID,
      createdAt: baseTime + index,
      updatedAt: baseTime + index,
    });
    added += 1;
  });
  if (added > 0) {
    emitMenuItemsChange();
  }
  return { added, skipped };
}
