import type {
  CreateMenuItemRequest,
  MenuRecord,
  UpdateMenuItemRequest,
} from '../types/menu';
import {
  DEFAULT_MAX_QUANTITY,
  MenuItemNotFoundError,
  MenuStoreUnavailableError,
  ValidationError,
  __resetInMemoryStoreForTests,
  createMenuItem,
  deleteMenuItem,
  listMenuItems,
  seedMenuItems,
  updateMenuItem,
  validateCreateRequest,
  validateUpdateRequest,
  withFirestore,
} from './menuService';
import { getCanteenFirestore } from '../config/firebase';

jest.mock('../config/firebase', () => ({
  ensureFirebaseAdminApp: jest.fn(),
  getCanteenFirestore: jest.fn(),
}));

const mockGetCanteenFirestore = jest.mocked(getCanteenFirestore);

const VALID_REQUEST = {
  categoryId: 'lunch',
  name: 'Veg Biryani',
  description: 'Aromatic.',
  price: 70,
};

interface StoreApi {
  docs: Map<string, MenuRecord>;
  getDoc: jest.Mock;
  setDoc: jest.Mock;
  deleteDoc: jest.Mock;
}

function makeFirestoreStore(initial: MenuRecord[] = []): StoreApi {
  const docs = new Map(initial.map((record) => [record.id, record]));
  const getDoc = jest.fn(async (id: string) => ({
    exists: docs.has(id),
    data: () => docs.get(id),
  }));
  const setDoc = jest.fn(
    async (id: string, data: unknown, options?: { merge?: boolean }) => {
      if (options?.merge) {
        const merged = { ...(docs.get(id) ?? {}), ...(data as MenuRecord) };
        docs.set(id, merged as MenuRecord);
        return;
      }
      docs.set(id, data as MenuRecord);
    },
  );
  const deleteDoc = jest.fn(async (id: string) => {
    docs.delete(id);
  });
  mockGetCanteenFirestore.mockReturnValue({
    collection: jest.fn((_name: string) => ({
      doc: (id: string) => ({
        get: () => getDoc(id),
        set: (data: unknown, options?: { merge?: boolean }) =>
          setDoc(id, data, options),
        delete: () => deleteDoc(id),
      }),
      orderBy: () => ({
        get: async () => ({
          docs: [...docs.values()].map((data) => ({ data: () => data })),
        }),
      }),
    })),
  } as never);
  return { docs, getDoc, setDoc, deleteDoc };
}

describe('menuService validators', () => {
  it('accepts a fully valid create request', () => {
    expect(() => validateCreateRequest(VALID_REQUEST)).not.toThrow();
  });

  const INVALID_CREATE_CASES: Array<[Record<string, unknown>, string]> = [
    [{ ...VALID_REQUEST, id: '' }, 'id cannot be empty'],
    [{ ...VALID_REQUEST, id: 'breakfast' }, 'id must start with "custom-"'],
    [{ ...VALID_REQUEST, categoryId: '   ' }, 'categoryId is required'],
    [{ ...VALID_REQUEST, name: '   ' }, 'name is required'],
    [
      { ...VALID_REQUEST, name: 'x'.repeat(121) },
      'name must be 120 characters or fewer',
    ],
    [
      { ...VALID_REQUEST, description: 'x'.repeat(501) },
      'description must be 500 characters or fewer',
    ],
    [{ ...VALID_REQUEST, price: 0 }, 'price must be greater than 0'],
    [{ ...VALID_REQUEST, price: 501 }, 'price must be greater than 0'],
    [{ ...VALID_REQUEST, price: Number.NaN }, 'price must be greater than 0'],
    [{ ...VALID_REQUEST, imageUrl: 42 }, 'imageUrl must be null or a string'],
    [{ ...VALID_REQUEST, minQuantity: 0 }, 'minQuantity must be null'],
    [{ ...VALID_REQUEST, minQuantity: 2.5 }, 'minQuantity must be null'],
    [{ ...VALID_REQUEST, maxQuantity: 0 }, 'maxQuantity must be null'],
    [{ ...VALID_REQUEST, maxQuantity: 1.5 }, 'maxQuantity must be null'],
  ];
  it.each(INVALID_CREATE_CASES)(
    'rejects invalid create request %j with ValidationError',
    (body) => {
      expect(() =>
        validateCreateRequest(body as Partial<CreateMenuItemRequest>),
      ).toThrow(ValidationError);
    },
  );

  it('builds a trimmed patch from an update request', () => {
    const patch = validateUpdateRequest({
      categoryId: '  lunch  ',
      name: '  Biryani Deluxe  ',
      description: 'Fresh',
      price: 80,
      isAvailable: false,
      imageUrl: null,
      minQuantity: 2,
      maxQuantity: 30,
    });

    expect(patch).toEqual({
      categoryId: 'lunch',
      name: 'Biryani Deluxe',
      description: 'Fresh',
      price: 80,
      isAvailable: false,
      imageUrl: null,
      minQuantity: 2,
      maxQuantity: 30,
    });
  });

  it('returns an empty patch for an empty update', () => {
    expect(validateUpdateRequest({})).toEqual({});
  });

  const INVALID_UPDATE_CASES: Array<[Record<string, unknown>, string]> = [
    [{ name: '   ' }, 'name cannot be empty'],
    [{ name: 'x'.repeat(121) }, 'name must be 120 characters or fewer'],
    [
      { description: 'x'.repeat(501) },
      'description must be 500 characters or fewer',
    ],
    [{ price: 0 }, 'price must be greater than 0'],
    [{ price: 501 }, 'price must be greater than 0'],
    [{ imageUrl: 42 }, 'imageUrl must be null or a string'],
    [{ isAvailable: 'yes' }, 'isAvailable must be a boolean'],
    [{ minQuantity: 0 }, 'minQuantity must be null'],
    [{ maxQuantity: 2.5 }, 'maxQuantity must be null'],
  ];
  it.each(INVALID_UPDATE_CASES)('rejects invalid update patch %j', (patch) => {
    expect(() => validateUpdateRequest(patch as UpdateMenuItemRequest)).toThrow(
      ValidationError,
    );
  });
});

describe('menuService in-memory store', () => {
  const ORIGINAL_ENV = { ...process.env };
  const consoleWarn = jest
    .spyOn(console, 'warn')
    .mockImplementation(() => undefined);

  beforeEach(() => {
    process.env.MENU_STORE = 'inmemory';
    __resetInMemoryStoreForTests();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
    consoleWarn.mockRestore();
  });

  it('starts empty', async () => {
    await expect(listMenuItems()).resolves.toEqual([]);
  });

  it('creates an item with defaults and lists it', async () => {
    const item = await createMenuItem(VALID_REQUEST);

    expect(item.id).toMatch(/^custom-/);
    expect(item).toMatchObject({
      categoryId: 'lunch',
      name: 'Veg Biryani',
      description: 'Aromatic.',
      price: 70,
      imageUrl: null,
      isAvailable: true,
      minQuantity: null,
      maxQuantity: DEFAULT_MAX_QUANTITY,
    });

    await expect(listMenuItems()).resolves.toMatchObject([
      { id: item.id, name: 'Veg Biryani' },
    ]);
  });

  it('honors an explicit id, imageUrl, min/max quantities and description', async () => {
    const imageUrl =
      'https://firebasestorage.googleapis.com/v0/b/canteen-bucket/o/menu-items%2Fcustom-biryani.jpg?alt=media';
    const item = await createMenuItem({
      id: 'custom-biryani',
      categoryId: 'lunch',
      name: 'Veg Biryani',
      description: 'Aromatic.',
      price: 70,
      imageUrl,
      minQuantity: 2,
      maxQuantity: 30,
    });

    expect(item).toMatchObject({
      id: 'custom-biryani',
      description: 'Aromatic.',
      imageUrl,
      minQuantity: 2,
      maxQuantity: 30,
    });
  });

  it('rejects a former bundled image path', async () => {
    await expect(
      createMenuItem({
        categoryId: 'lunch',
        name: 'Veg Biryani',
        description: 'Aromatic.',
        price: 70,
        imageUrl: '/images/food/lunch-veg-biryani.jpg',
      }),
    ).rejects.toThrow(/http\(s\)/);
  });

  it('updates only the given fields and keeps the rest', async () => {
    const created = await createMenuItem(VALID_REQUEST);

    const updated = await updateMenuItem(created.id, {
      name: 'Biryani Deluxe',
      price: 80,
    });

    expect(updated).toMatchObject({
      id: created.id,
      name: 'Biryani Deluxe',
      price: 80,
    });
    const listed = await listMenuItems();
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ categoryId: 'lunch', isAvailable: true });
  });

  it('throws MenuItemNotFoundError when updating a missing item', async () => {
    await expect(updateMenuItem('nope', { price: 10 })).rejects.toBeInstanceOf(
      MenuItemNotFoundError,
    );
  });

  it('deletes an item and reports 404 for a second delete', async () => {
    const created = await createMenuItem(VALID_REQUEST);

    await expect(deleteMenuItem(created.id)).resolves.toBeUndefined();
    await expect(listMenuItems()).resolves.toEqual([]);
    await expect(deleteMenuItem(created.id)).rejects.toBeInstanceOf(
      MenuItemNotFoundError,
    );
  });

  it('seeds missing ids once and skips on repeat runs', async () => {
    const seed = [
      {
        id: 'lunch-biryani',
        categoryId: 'lunch',
        name: 'Biryani',
        description: '',
        price: 70,
        imageUrl: null,
        isAvailable: true,
        minQuantity: null,
        maxQuantity: null,
      },
    ];

    await expect(seedMenuItems(seed)).resolves.toEqual({
      added: 1,
      skipped: 0,
    });
    await expect(seedMenuItems(seed)).resolves.toEqual({
      added: 0,
      skipped: 1,
    });
    await expect(listMenuItems()).resolves.toHaveLength(1);
  });

  it('defaults a seed without maxQuantity to the ceiling', async () => {
    await seedMenuItems([
      {
        id: 'drink-lassi',
        categoryId: 'drinks',
        name: 'Lassi',
        description: '',
        price: 40,
        imageUrl: null,
        isAvailable: true,
        minQuantity: null,
        maxQuantity: null,
      },
    ]);

    expect((await listMenuItems())[0]).toMatchObject({ maxQuantity: 20 });
  });

  it('rejects malformed seed payloads with ValidationError', async () => {
    await expect(seedMenuItems([{ id: '' } as never])).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(seedMenuItems('nope' as never)).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('refuses mutations in implicit in-memory mode', async () => {
    delete process.env.MENU_STORE;
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.GOOGLE_CLOUD_PROJECT;
    delete process.env.GCLOUD_PROJECT;

    await expect(listMenuItems()).resolves.toEqual([]);
    await expect(createMenuItem(VALID_REQUEST)).rejects.toBeInstanceOf(
      MenuStoreUnavailableError,
    );
    await expect(
      updateMenuItem('custom-x', { price: 10 }),
    ).rejects.toBeInstanceOf(MenuStoreUnavailableError);
    await expect(deleteMenuItem('custom-x')).rejects.toBeInstanceOf(
      MenuStoreUnavailableError,
    );
    await expect(
      seedMenuItems([
        {
          id: 'custom-x',
          categoryId: 'lunch',
          name: 'X',
          description: '',
          price: 10,
          imageUrl: null,
          isAvailable: true,
          minQuantity: null,
          maxQuantity: null,
        },
      ]),
    ).rejects.toBeInstanceOf(MenuStoreUnavailableError);
  });
});

describe('menuService firestore store', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.MENU_STORE = 'firestore';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('lists stored records sorted and stripped of internal fields', async () => {
    const store = makeFirestoreStore([
      {
        id: 'lunch-biryani',
        categoryId: 'lunch',
        name: 'Biryani',
        description: '',
        price: 70,
        imageUrl: null,
        isAvailable: true,
        minQuantity: null,
        maxQuantity: 20,
        branchId: 'everest-hq',
        createdAt: 1,
        updatedAt: 1,
      },
    ]);

    await expect(listMenuItems()).resolves.toEqual([
      {
        id: 'lunch-biryani',
        categoryId: 'lunch',
        name: 'Biryani',
        description: '',
        price: 70,
        imageUrl: null,
        isAvailable: true,
        minQuantity: null,
        maxQuantity: 20,
      },
    ]);
    expect(store.getDoc).not.toHaveBeenCalled();
  });

  it('creates an item via set', async () => {
    const store = makeFirestoreStore();

    const item = await createMenuItem({ ...VALID_REQUEST, id: 'custom-x' });

    expect(item.id).toBe('custom-x');
    const written = store.docs.get('custom-x');
    expect(written).toMatchObject({
      id: 'custom-x',
      branchId: 'everest-hq',
      name: 'Veg Biryani',
      description: 'Aromatic.',
      price: 70,
      imageUrl: null,
      isAvailable: true,
      minQuantity: null,
      maxQuantity: null,
    });
    expect(typeof written?.createdAt).toBe('number');
    expect(typeof written?.updatedAt).toBe('number');
  });

  it('updates an existing doc and returns the merged record', async () => {
    const store = makeFirestoreStore([
      {
        id: 'lunch-biryani',
        categoryId: 'lunch',
        name: 'Biryani',
        description: '',
        price: 70,
        imageUrl: null,
        isAvailable: true,
        minQuantity: null,
        maxQuantity: 20,
        branchId: 'everest-hq',
        createdAt: 1,
        updatedAt: 1,
      },
    ]);

    const updated = await updateMenuItem('lunch-biryani', { price: 90 });

    expect(updated).toMatchObject({ id: 'lunch-biryani', price: 90 });
    expect(store.getDoc).toHaveBeenCalled();
  });

  it('throws MenuItemNotFoundError when updating a missing firestore doc', async () => {
    makeFirestoreStore();

    await expect(updateMenuItem('nope', { price: 10 })).rejects.toBeInstanceOf(
      MenuItemNotFoundError,
    );
  });

  it('throws MenuItemNotFoundError when the read-back after updating disappears', async () => {
    const record: MenuRecord = {
      id: 'lunch-biryani',
      categoryId: 'lunch',
      name: 'Biryani',
      description: '',
      price: 70,
      imageUrl: null,
      isAvailable: true,
      minQuantity: null,
      maxQuantity: 20,
      branchId: 'everest-hq',
      createdAt: 1,
      updatedAt: 1,
    };
    const store = makeFirestoreStore([record]);
    store.getDoc
      .mockResolvedValueOnce({ exists: true, data: () => record })
      .mockResolvedValueOnce({ exists: false, data: () => undefined });

    await expect(
      updateMenuItem('lunch-biryani', { price: 90 }),
    ).rejects.toBeInstanceOf(MenuItemNotFoundError);
  });

  it('deletes an existing doc and throws on a missing one', async () => {
    const record: MenuRecord = {
      id: 'lunch-biryani',
      categoryId: 'lunch',
      name: 'Biryani',
      description: '',
      price: 70,
      imageUrl: null,
      isAvailable: true,
      minQuantity: null,
      maxQuantity: 20,
      branchId: 'everest-hq',
      createdAt: 1,
      updatedAt: 1,
    };
    const store = makeFirestoreStore([record]);

    await expect(deleteMenuItem('lunch-biryani')).resolves.toBeUndefined();
    expect(store.docs.has('lunch-biryani')).toBe(false);

    await expect(deleteMenuItem('nope')).rejects.toBeInstanceOf(
      MenuItemNotFoundError,
    );
  });

  it('seeds items idempotently across runs', async () => {
    const store = makeFirestoreStore();

    const seedPayload = [
      {
        id: 'lunch-biryani',
        categoryId: 'lunch',
        name: 'Biryani',
        description: '',
        price: 70,
        imageUrl: null,
        isAvailable: true,
        minQuantity: null,
        maxQuantity: null,
      },
    ];

    await expect(seedMenuItems(seedPayload)).resolves.toEqual({
      added: 1,
      skipped: 0,
    });
    await expect(seedMenuItems(seedPayload)).resolves.toEqual({
      added: 0,
      skipped: 1,
    });
    expect(store.docs.size).toBe(1);
  });
});

describe('menuService.withFirestore', () => {
  it('wraps unexpected operation failures in MenuStoreUnavailableError', async () => {
    await expect(
      withFirestore(() => Promise.reject(new Error('network down'))),
    ).rejects.toBeInstanceOf(MenuStoreUnavailableError);
  });

  it('lets domain errors such as MenuItemNotFoundError pass through', async () => {
    await expect(
      withFirestore(() => {
        throw new MenuItemNotFoundError('custom-x');
      }),
    ).rejects.toBeInstanceOf(MenuItemNotFoundError);
  });
});
