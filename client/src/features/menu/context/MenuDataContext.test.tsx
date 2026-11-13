import { act } from 'react';
import { Image, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import renderer from 'react-test-renderer';

jest.mock('../../../services/firebase/firebase', () => ({
  getAuthenticatedIdToken: jest.fn(async () => null),
}));

const mockRealtimeCallbacks: ((items: unknown[]) => void)[] = [];
type RealtimeOnItems = (items: unknown[]) => void;

jest.mock('../services/menuRealtime', () => ({
  realtimeMenuSupported: () => true,
  subscribeRemoteMenu: (onItems: unknown) => {
    mockRealtimeCallbacks.push(onItems as RealtimeOnItems);
    return jest.fn();
  },
  realtimeMenuItemsSSESupported: () => false,
  subscribeRemoteMenuItemsSSE: (onItems: unknown) => {
    mockRealtimeCallbacks.push(onItems as RealtimeOnItems);
    return jest.fn();
  },
  realtimeMenuCategoriesSSESupported: () => false,
  subscribeRemoteMenuCategoriesSSE: jest.fn(() => jest.fn()),
  subscribeRemoteCanteenStatus: jest.fn(() => jest.fn()),
}));

import { MENU_CATEGORIES, MENU_ITEMS } from '../data/menuData';
import {
  MenuDataProvider,
  STATUS_SAVE_LATENCY_MS,
  useMenuData,
  type MenuDataContextValue,
} from './MenuDataContext';
import type { ItemSaveResult } from '../components/ItemFormModal/ItemFormModal';
import { logger } from '../../../utils/logger';
import * as menuStorage from '../services/menuStorage';
import * as categoryStorage from '../services/categoryStorage';
import * as canteenStatusStorage from '../services/canteenStatusStorage';

function Probe({
  onState,
}: {
  onState: (value: MenuDataContextValue) => void;
}) {
  onState(useMenuData());
  return <Text>probe</Text>;
}

async function mountProbe(
  onState: (value: MenuDataContextValue) => void,
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <MenuDataProvider>
        <Probe onState={onState} />
      </MenuDataProvider>,
    );
    await Promise.resolve();
    await Promise.resolve();
  });
  return tree;
}

describe('MenuDataContext persistence', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('falls back to seeded items when storage is empty', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    expect(state.items).toEqual(MENU_ITEMS);
    await act(async () => {
      tree.unmount();
    });
  });

  it('restores edits, additions and availability across a remount', async () => {
    let state!: MenuDataContextValue;
    const first = await mountProbe((value) => {
      state = value;
    });

    act(() => {
      state.toggleItemAvailability('breakfast-aloo-paratha');
    });
    act(() => {
      state.saveItem({
        name: 'Persistence Test Item',
        description: 'Added by the sync test.',
        price: 15,
        minQuantity: 2,
        categoryId: 'snacks',
      });
    });
    act(() => {
      state.deleteItem('breakfast-bread-omelette');
    });
    await act(async () => {
      first.unmount();
    });

    let restored!: MenuDataContextValue;
    const second = await mountProbe((value) => {
      restored = value;
    });

    const toggled = restored.items.find(
      (item) => item.id === 'breakfast-aloo-paratha',
    );
    expect(toggled?.isAvailable).toBe(false);
    expect(
      restored.items.some((item) => item.name === 'Persistence Test Item'),
    ).toBe(true);
    expect(
      restored.items.some((item) => item.id === 'breakfast-bread-omelette'),
    ).toBe(false);

    await act(async () => {
      second.unmount();
    });
  });

  it('persists and restores the Open/Paused state across a remount', async () => {
    let state!: MenuDataContextValue;
    const first = await mountProbe((value) => {
      state = value;
    });
    expect(state.status).toBe('open');

    jest.useFakeTimers();
    act(() => {
      state.toggleStatus();
    });
    await act(async () => {
      jest.advanceTimersByTime(STATUS_SAVE_LATENCY_MS);
    });
    expect(state.status).toBe('paused');
    expect(AsyncStorage.getItem('canteen.status.v1')).resolves.toBe(
      JSON.stringify('paused'),
    );
    await act(async () => {
      first.unmount();
    });
    jest.useRealTimers();

    let restored!: MenuDataContextValue;
    const second = await mountProbe((value) => {
      restored = value;
    });
    expect(restored.status).toBe('paused');

    await act(async () => {
      second.unmount();
    });
  });

  it('toggles Hide/Show correctly on rapid consecutive taps', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    const targetId = 'breakfast-aloo-paratha';
    expect(state.items.find((i) => i.id === targetId)?.isAvailable).toBe(true);

    act(() => {
      state.toggleItemAvailability(targetId);
      state.toggleItemAvailability(targetId);
    });

    const after = state.items.find((i) => i.id === targetId);
    expect(after?.isAvailable).toBe(true);

    await act(async () => {
      tree.unmount();
    });
  });
});

describe('MenuDataContext remote fallback', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('logs rejected remote reads and still becomes ready with local data', async () => {
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const failure = new Error('remote unavailable');
    jest
      .spyOn(menuStorage, 'seedRemoteMenuIfFirstRun')
      .mockRejectedValue(failure);
    jest
      .spyOn(menuStorage, 'fetchAndCacheRemoteItems')
      .mockRejectedValue(failure);
    jest
      .spyOn(canteenStatusStorage, 'fetchAndCacheRemoteCanteenStatus')
      .mockRejectedValue(failure);
    jest
      .spyOn(categoryStorage, 'fetchAndCacheRemoteCategories')
      .mockRejectedValue(failure);

    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    for (let attempt = 0; attempt < 20 && !state.isMenuReady; attempt += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }

    expect(state.isMenuReady).toBe(true);
    expect(state.items).toEqual(MENU_ITEMS);
    expect(state.categories).toEqual(MENU_CATEGORIES);
    expect(state.status).toBe('open');

    const warnings = warn.mock.calls.map(([message]) => String(message));
    expect(warnings).toEqual(
      expect.arrayContaining([
        expect.stringContaining('menu items remote read failed'),
        expect.stringContaining('canteen status remote read failed'),
        expect.stringContaining('menu categories remote read failed'),
      ]),
    );

    await act(async () => {
      tree.unmount();
    });
  });
});

function restoreEnvKeys(original: NodeJS.ProcessEnv): void {
  for (const key of Object.keys(process.env)) {
    if (!(key in original)) {
      delete process.env[key];
    }
  }
  for (const [key, value] of Object.entries(original)) {
    if (value !== undefined && process.env[key] !== value) {
      process.env[key] = value;
    }
  }
}

describe('MenuDataContext shared-store pushes (remote sync on)', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(async () => {
    await AsyncStorage.clear();
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://api.test';
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [], added: 0, skipped: 0 }),
    });
  });

  afterEach(() => {
    restoreEnvKeys(ORIGINAL_ENV);
    jest.restoreAllMocks();
  });

  function callsTo(method: string, urlPart: string): unknown[][] {
    return (global.fetch as jest.Mock).mock.calls.filter(
      ([url, init]) =>
        String(url).includes(urlPart) &&
        (init as RequestInit | undefined)?.method === method,
    );
  }

  it('pushes create, edit, hide/show and delete to the API', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      state.saveItem({
        name: 'Shared Special',
        description: 'Created during the sync test.',
        price: 60,
        minQuantity: null,
        categoryId: 'snacks',
      });
    });
    const createdId = state.items.find((item) =>
      item.id.startsWith('custom-'),
    )?.id;
    expect(createdId).toBeDefined();

    act(() => {
      state.toggleItemAvailability('breakfast-aloo-paratha');
    });
    act(() => {
      state.deleteItem('breakfast-bread-omelette');
    });
    act(() => {
      state.saveItem(
        {
          name: 'Shared Special Renamed',
          description: 'Created during the sync test.',
          price: 65,
          minQuantity: null,
          categoryId: 'snacks',
        },
        createdId,
      );
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(callsTo('POST', '/api/v1/menu/items')).toHaveLength(1);
    expect(
      callsTo('PATCH', '/api/v1/menu/items/breakfast-aloo-paratha'),
    ).toHaveLength(1);
    expect(
      callsTo('DELETE', '/api/v1/menu/items/breakfast-bread-omelette'),
    ).toHaveLength(1);
    expect(callsTo('PATCH', `/api/v1/menu/items/${createdId}`)).toHaveLength(1);

    await act(async () => {
      tree.unmount();
    });
  });

  it('deleting a freshly created item removes it and pushes that id to the API', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      state.saveItem({
        name: 'Deleted Right After Create',
        description: 'Removed immediately.',
        price: 55,
        minQuantity: null,
        categoryId: 'snacks',
      });
    });
    const createdId = state.items.find((item) =>
      item.id.startsWith('custom-'),
    )?.id;
    expect(createdId).toBeDefined();

    act(() => {
      state.deleteItem(createdId as string);
    });
    expect(state.items.find((item) => item.id === createdId)).toBeUndefined();

    await act(async () => {
      await Promise.resolve();
    });

    expect(callsTo('DELETE', `/api/v1/menu/items/${createdId}`)).toHaveLength(
      1,
    );

    await act(async () => {
      tree.unmount();
    });
  });

  it('pushes Open/Paused toggles to the shared store', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    await act(async () => {
      await Promise.resolve();
    });

    jest.useFakeTimers();
    act(() => {
      state.toggleStatus();
    });
    await act(async () => {
      jest.advanceTimersByTime(STATUS_SAVE_LATENCY_MS);
    });
    jest.useRealTimers();

    await act(async () => {
      await Promise.resolve();
    });

    const puts = callsTo('PUT', '/api/v1/canteen/status');
    expect(puts).toHaveLength(1);
    const init = (puts[0] as unknown[])[1] as RequestInit;
    expect(JSON.parse(String(init.body))).toStrictEqual({ status: 'paused' });

    await act(async () => {
      tree.unmount();
    });
  });

  it('pushes each side of a rapid Hide/Show toggle with the right payload', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      state.toggleItemAvailability('breakfast-aloo-paratha');
      state.toggleItemAvailability('breakfast-aloo-paratha');
    });

    await act(async () => {
      await Promise.resolve();
    });

    const patches = callsTo(
      'PATCH',
      '/api/v1/menu/items/breakfast-aloo-paratha',
    );
    expect(patches).toHaveLength(2);
    const bodies = patches.map(([, init]) => {
      const parsed = JSON.parse(String((init as RequestInit).body)) as {
        isAvailable?: boolean;
      };
      return parsed.isAvailable;
    });
    expect(bodies).toEqual([false, true]);

    await act(async () => {
      tree.unmount();
    });
  });

  it('updates categoryId without creating duplicates', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    const originalCount = state.items.length;
    const item = state.items.find((i) => i.id === 'breakfast-aloo-paratha');
    expect(item).toBeDefined();
    expect(item!.categoryId).toBe('breakfast');

    act(() => {
      state.saveItem(
        {
          name: item!.name,
          description: item!.description,
          price: item!.price,
          minQuantity: item!.minQuantity,
          categoryId: 'snacks',
        },
        'breakfast-aloo-paratha',
      );
    });

    expect(state.items.length).toBe(originalCount);
    const updated = state.items.find((i) => i.id === 'breakfast-aloo-paratha');
    expect(updated?.categoryId).toBe('snacks');
    expect(updated?.name).toBe(item!.name);

    const duplicates = state.items.filter((i) => i.name === item!.name);
    expect(duplicates).toHaveLength(1);

    await act(async () => {
      tree.unmount();
    });
  });
});

describe('MenuDataContext category management', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('starts with the built-in categories', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    expect(state.categories.map((category) => category.id)).toEqual(
      MENU_CATEGORIES.map((category) => category.id),
    );

    await act(async () => {
      tree.unmount();
    });
  });

  it('adds a custom category and persists it across a remount', async () => {
    let state!: MenuDataContextValue;
    const first = await mountProbe((value) => {
      state = value;
    });

    act(() => {
      state.addCategory('Desserts');
    });
    const added = state.categories.find(
      (category) => category.label === 'Desserts',
    );
    expect(added).toBeDefined();
    expect(added?.isDefault).toBe(false);
    expect(added?.id).toMatch(/^custom-/);

    await act(async () => {
      first.unmount();
    });

    let restored!: MenuDataContextValue;
    const second = await mountProbe((value) => {
      restored = value;
    });
    expect(
      restored.categories.some((category) => category.label === 'Desserts'),
    ).toBe(true);

    await act(async () => {
      second.unmount();
    });
  });

  it('places a new custom category just before the trailing Other', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    act(() => {
      state.addCategory('Desserts');
    });

    const ids = state.categories.map((category) => category.id);
    const dessertsIndex = ids.indexOf(
      state.categories.find((category) => category.label === 'Desserts')!.id,
    );
    const specialsIndex = ids.indexOf('specials');

    expect(dessertsIndex).toBeGreaterThan(-1);
    expect(specialsIndex).toBe(ids.length - 1);
    expect(dessertsIndex).toBe(specialsIndex - 1);

    await act(async () => {
      tree.unmount();
    });
  });

  it('uses the fallback emoji when none is supplied', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    act(() => {
      state.addCategory('Grills');
    });
    const added = state.categories.find(
      (category) => category.label === 'Grills',
    );
    expect(added?.emoji).toBe('🍽️');

    await act(async () => {
      tree.unmount();
    });
  });

  it('removes a custom category', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    act(() => {
      state.addCategory('Desserts');
    });
    const addedId = state.categories.find(
      (category) => category.label === 'Desserts',
    )!.id;

    let removed = false;
    act(() => {
      removed = state.deleteCategory(addedId);
    });
    expect(removed).toBe(true);
    expect(state.categories.some((category) => category.id === addedId)).toBe(
      false,
    );

    await act(async () => {
      tree.unmount();
    });
  });

  it('refuses to delete a default category', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    let removed = false;
    act(() => {
      removed = state.deleteCategory('breakfast');
    });
    expect(removed).toBe(false);
    expect(
      state.categories.some((category) => category.id === 'breakfast'),
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
  });

  it('refuses to delete the "All" pseudo-category', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    let removed = true;
    act(() => {
      removed = state.deleteCategory('all');
    });
    expect(removed).toBe(false);

    await act(async () => {
      tree.unmount();
    });
  });

  it('refuses to delete a category that still has items', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    act(() => {
      state.addCategory('Loaded');
    });
    const loadedId = state.categories.find(
      (category) => category.label === 'Loaded',
    )!.id;

    act(() => {
      state.saveItem({
        name: 'Item in Loaded',
        description: 'Belongs to the custom category.',
        price: 10,
        minQuantity: null,
        categoryId: loadedId,
      });
    });

    let removed = true;
    act(() => {
      removed = state.deleteCategory(loadedId);
    });
    expect(removed).toBe(false);
    expect(state.categories.some((category) => category.id === loadedId)).toBe(
      true,
    );

    await act(async () => {
      tree.unmount();
    });
  });
});

describe('MenuDataContext category remote pushes (remote sync on)', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(async () => {
    await AsyncStorage.clear();
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://api.test';
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ categories: MENU_CATEGORIES }),
    });
  });

  afterEach(() => {
    restoreEnvKeys(ORIGINAL_ENV);
    jest.restoreAllMocks();
  });

  function callsTo(method: string, urlPart: string): unknown[][] {
    return (global.fetch as jest.Mock).mock.calls.filter(
      ([url, init]) =>
        String(url).includes(urlPart) &&
        (init as RequestInit | undefined)?.method === method,
    );
  }

  it('pushes a created category and a deleted category to the API', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      state.addCategory('Desserts');
    });
    const addedId = state.categories.find(
      (category) => category.label === 'Desserts',
    )!.id;

    act(() => {
      state.deleteCategory(addedId);
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(callsTo('POST', '/api/v1/menu/categories')).toHaveLength(1);
    expect(
      callsTo('DELETE', `/api/v1/menu/categories/${addedId}`),
    ).toHaveLength(1);

    await act(async () => {
      tree.unmount();
    });
  });

  describe('photos', () => {
    const REMOTE_PHOTO = 'https://cdn.test/menu-items/custom-1/menu-photo.jpg';

    function routeFetch(
      overrides: {
        imageUrl?: string | null;
        uploadOk?: boolean;
        createOk?: boolean;
      } = {},
    ) {
      const imageUrl =
        overrides.imageUrl === undefined ? REMOTE_PHOTO : overrides.imageUrl;
      global.fetch = jest.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET';
        if (String(url).endsWith('/image')) {
          if (method === 'POST') {
            if (overrides.uploadOk === false) {
              return {
                ok: false,
                status: 500,
                json: async () => ({ error: { message: 'upload failed' } }),
              };
            }
            return {
              ok: true,
              status: 200,
              json: async () => ({ item: { id: 'x', imageUrl } }),
            };
          }
          return {
            ok: true,
            status: 200,
            json: async () => ({ imageUrl: null }),
          };
        }
        if (method === 'POST' && String(url).endsWith('/api/v1/menu/items')) {
          if (overrides.createOk === false) {
            return { ok: false, status: 500, json: async () => ({}) };
          }
          return { ok: true, status: 201, json: async () => ({ item: {} }) };
        }
        return { ok: true, status: 200, json: async () => ({ items: [] }) };
      }) as unknown as typeof fetch;
    }

    async function flush(turns = 6): Promise<void> {
      for (let i = 0; i < turns; i += 1) {
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 0));
        });
      }
    }

    async function waitFor(
      predicate: () => boolean,
      description: string,
      maxAttempts = 40,
    ): Promise<void> {
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        if (predicate()) {
          return;
        }
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 0));
        });
      }
      throw new Error(`Timed out waiting for ${description}`);
    }

    afterEach(async () => {
      await flush();
    });

    function customItem(state: MenuDataContextValue) {
      return state.items.find((item) => item.id.startsWith('custom-'));
    }

    let latestCachedMenu: string | null = null;

    function cacheSettledWithout(needle: string): boolean {
      return latestCachedMenu !== null && !latestCachedMenu.includes(needle);
    }

    beforeEach(() => {
      latestCachedMenu = null;
      jest
        .spyOn(AsyncStorage, 'setItem')
        .mockImplementation(async (key: string, value: string) => {
          if (key === 'menu.items.v2') {
            latestCachedMenu = value;
          }
          return AsyncStorage.multiSet([[key, value]]);
        });
    });

    async function stateWith(
      save: (state: MenuDataContextValue) => void,
    ): Promise<{
      getState: () => MenuDataContextValue;
      tree: renderer.ReactTestRenderer;
    }> {
      let state!: MenuDataContextValue;
      const tree = await mountProbe((value) => {
        state = value;
      });
      await waitFor(() => state.isMenuReady, 'the initial menu load');
      act(() => {
        save(state);
      });
      return { getState: () => state, tree };
    }

    async function saveAndAwait(
      draft: Parameters<MenuDataContextValue['saveItem']>[0],
    ): Promise<ItemSaveResult> {
      let state!: MenuDataContextValue;
      await mountProbe((value) => {
        state = value;
      });
      await waitFor(() => state.isMenuReady, 'the initial menu load');
      let result!: ItemSaveResult;
      await act(async () => {
        result = await state.saveItem(draft);
      });
      return result;
    }

    const NEW_DRAFT = {
      name: 'Paneer Tikka',
      description: 'Charred.',
      price: 90,
      minQuantity: null,
      categoryId: 'snacks',
    };

    const NEW_WITH_PHOTO = {
      ...NEW_DRAFT,
      imagePreviewUri: 'file:///tmp/new.jpg',
    };
    const REPLACE_PHOTO = {
      ...NEW_DRAFT,
      imagePreviewUri: 'file:///tmp/replace.jpg',
    };
    const PHOTO_ITEM_ID = 'breakfast-aloo-paratha';

    it('shows the local photo straight away for a new item', async () => {
      routeFetch();
      const { getState } = await stateWith((s) => s.saveItem(NEW_WITH_PHOTO));

      expect(customItem(getState())?.imageUrl).toBe('file:///tmp/new.jpg');
    });

    it('uploads the photo after the item is created and swaps in the remote url', async () => {
      routeFetch();
      const { getState } = await stateWith((s) => s.saveItem(NEW_WITH_PHOTO));

      await waitFor(
        () => customItem(getState())?.imageUrl === REMOTE_PHOTO,
        'the uploaded photo to replace the local preview',
      );

      const createdId = customItem(getState())?.id;
      expect(callsTo('POST', `/items/${createdId}/image`)).toHaveLength(1);
    });

    it('creates the item without a photo so no local uri is ever stored', async () => {
      routeFetch();
      await stateWith((s) => s.saveItem(NEW_WITH_PHOTO));

      await waitFor(
        () => callsTo('POST', '/image').length === 1,
        'the photo upload',
      );

      const create = (global.fetch as jest.Mock).mock.calls.find(
        ([url, init]: [string, RequestInit]) =>
          init?.method === 'POST' &&
          String(url ?? '').endsWith('/api/v1/menu/items'),
      );
      expect(JSON.parse(String(create?.[1]?.body)).imageUrl).toBeNull();
    });

    it('keeps the local preview out of the cached copy', async () => {
      routeFetch({ uploadOk: false });
      await stateWith((s) => s.saveItem(NEW_WITH_PHOTO));

      await waitFor(
        () => cacheSettledWithout('file:///tmp/new.jpg'),
        'the cached menu to settle without the local preview',
      );
    });

    it('resolves the save with the stored photo url', async () => {
      routeFetch();
      await expect(saveAndAwait(NEW_WITH_PHOTO)).resolves.toEqual({
        itemId: expect.any(String),
        photoUrl: REMOTE_PHOTO,
        photoError: null,
      });
    });

    it('removes a newly created item when the server rejects its photo', async () => {
      routeFetch({ uploadOk: false });
      const { getState } = await stateWith((state) =>
        state.saveItem(NEW_WITH_PHOTO),
      );

      await waitFor(
        () => customItem(getState()) === undefined,
        'the failed photo item to be removed locally',
      );

      expect(
        (global.fetch as jest.Mock).mock.calls.filter(
          ([url, init]: [string, RequestInit]) =>
            String(url) === 'http://api.test/api/v1/menu/items' &&
            init?.method === 'POST',
        ),
      ).toHaveLength(1);
      expect(callsTo('POST', '/image')).toHaveLength(1);
      expect(callsTo('DELETE', '/image')).toHaveLength(1);
      expect(
        (global.fetch as jest.Mock).mock.calls.some(
          ([url, init]: [string, RequestInit]) =>
            String(url).match(/\/api\/v1\/menu\/items\/custom-[^/]+$/) &&
            init?.method === 'DELETE',
        ),
      ).toBe(true);
    });

    it('creates before uploading so the server can resolve the item', async () => {
      routeFetch();
      const { getState } = await stateWith((s) => s.saveItem(NEW_WITH_PHOTO));

      await waitFor(
        () => callsTo('POST', '/image').length === 1,
        'the photo upload',
      );

      const createdId = customItem(getState())?.id;
      const writes = (global.fetch as jest.Mock).mock.calls
        .map(([url, init]: [string, RequestInit]): [string, string] => [
          String(url ?? ''),
          init?.method ?? 'GET',
        ])
        .filter(
          ([url, method]) =>
            method === 'POST' &&
            (url.endsWith('/api/v1/menu/items') || url.endsWith('/image')),
        );
      expect(writes).toEqual([
        ['http://api.test/api/v1/menu/items', 'POST'],
        [`http://api.test/api/v1/menu/items/${createdId}/image`, 'POST'],
      ]);
    });

    it('does not upload when the create push was rejected', async () => {
      routeFetch({ createOk: false });
      await stateWith((s) => s.saveItem(NEW_WITH_PHOTO));
      await flush();

      expect(callsTo('POST', '/image')).toHaveLength(0);
    });

    it('keeps the photo local when the create push was rejected', async () => {
      routeFetch({ createOk: false });
      const { getState } = await stateWith((s) => s.saveItem(NEW_WITH_PHOTO));
      await flush();

      expect(customItem(getState())?.imageUrl).toBe('file:///tmp/new.jpg');
    });

    it('does not leave a failed photo item in the cached menu', async () => {
      routeFetch({ uploadOk: false });
      await stateWith((state) => state.saveItem(NEW_WITH_PHOTO));
      await waitFor(
        () =>
          latestCachedMenu !== null &&
          !latestCachedMenu.includes('Paneer Tikka'),
        'the failed item to be removed from the cached menu',
      );
    });

    it('uploads a replacement photo for an existing item', async () => {
      routeFetch();
      const { getState } = await stateWith((s) =>
        s.saveItem(REPLACE_PHOTO, PHOTO_ITEM_ID),
      );

      await waitFor(
        () =>
          getState().items.find((item) => item.id === PHOTO_ITEM_ID)
            ?.imageUrl === REMOTE_PHOTO,
        'the replacement photo to land',
      );
      expect(callsTo('POST', `/items/${PHOTO_ITEM_ID}/image`)).toHaveLength(1);
    });

    it('keeps the local preview visible until the replacement lands', async () => {
      routeFetch();
      const { getState } = await stateWith((s) =>
        s.saveItem(REPLACE_PHOTO, PHOTO_ITEM_ID),
      );

      expect(
        getState().items.find((item) => item.id === PHOTO_ITEM_ID)?.imageUrl,
      ).toBe('file:///tmp/replace.jpg');
    });

    it('never leaks the photo draft keys onto the item or the patch', async () => {
      routeFetch();
      await stateWith((s) => s.saveItem(REPLACE_PHOTO, PHOTO_ITEM_ID));

      await waitFor(
        () => callsTo('PATCH', `/items/${PHOTO_ITEM_ID}`).length === 1,
        'the item patch',
      );
      await flush();

      const patch = callsTo('PATCH', `/items/${PHOTO_ITEM_ID}`)[0];
      const body = JSON.parse(String((patch?.[1] as RequestInit).body));
      expect(body).not.toHaveProperty('imagePreviewUri');
      expect(body).not.toHaveProperty('removeImage');

      const stored = JSON.parse(
        (await AsyncStorage.getItem('menu.items.v2')) ?? '[]',
      ) as Record<string, unknown>[];
      for (const item of stored) {
        expect(item).not.toHaveProperty('imagePreviewUri');
        expect(item).not.toHaveProperty('removeImage');
      }
    });

    it('removes a stored photo through the image endpoint', async () => {
      routeFetch();
      const { getState } = await stateWith((s) =>
        s.saveItem({ ...NEW_DRAFT, removeImage: true }, PHOTO_ITEM_ID),
      );
      await flush();

      expect(callsTo('DELETE', `/items/${PHOTO_ITEM_ID}/image`)).toHaveLength(
        1,
      );
      expect(
        getState().items.find((item) => item.id === PHOTO_ITEM_ID)?.imageUrl,
      ).toBeNull();
    });

    it('does not send a PATCH for a removal-only edit', async () => {
      routeFetch();
      await stateWith((s) =>
        s.saveItem({ ...NEW_DRAFT, removeImage: true }, PHOTO_ITEM_ID),
      );
      await flush();

      expect(callsTo('PATCH', `/items/${PHOTO_ITEM_ID}`)).toHaveLength(0);
    });

    it('touches no image endpoint when the photo is untouched', async () => {
      routeFetch();
      await stateWith((s) => s.saveItem(NEW_DRAFT, PHOTO_ITEM_ID));
      await flush();

      expect(callsTo('POST', `/items/${PHOTO_ITEM_ID}/image`)).toHaveLength(0);
      expect(callsTo('DELETE', `/items/${PHOTO_ITEM_ID}/image`)).toHaveLength(
        0,
      );
    });

    it('keeps the local preview and skips the upload when sync is off', async () => {
      process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'off';
      routeFetch();
      const { getState } = await stateWith((s) => s.saveItem(NEW_WITH_PHOTO));
      await flush();

      expect(callsTo('POST', '/image')).toHaveLength(0);
      expect(customItem(getState())?.imageUrl).toBe('file:///tmp/new.jpg');
    });

    it('accepts the server echo of its own photo after the write settles', async () => {
      routeFetch();
      const { getState } = await stateWith((s) => s.saveItem(NEW_WITH_PHOTO));

      await waitFor(
        () => customItem(getState())?.imageUrl === REMOTE_PHOTO,
        'the uploaded photo to replace the local preview',
      );

      const optimistic = customItem(getState());
      expect(optimistic).toBeDefined();
      const serverItem = {
        ...optimistic!,
        imageUrl: `${REMOTE_PHOTO}?v=2`,
      };
      const onItems = mockRealtimeCallbacks[mockRealtimeCallbacks.length - 1];
      onItems?.([serverItem]);
      await flush();

      expect(customItem(getState())?.imageUrl).toBe(`${REMOTE_PHOTO}?v=2`);
    });
  });
});

describe('MenuDataContext item image prefetch', () => {
  const REMOTE_PHOTO =
    'https://firebasestorage.googleapis.com/v0/b/bucket/o/menu-items%2Fphoto-item.jpg?alt=media&v=1';

  const PHOTO_ITEM = {
    id: 'photo-item',
    categoryId: 'snacks',
    name: 'Photo item',
    description: 'Has a remote photo',
    price: 20,
    imageUrl: REMOTE_PHOTO,
    isAvailable: true,
    minQuantity: null,
    maxQuantity: 20,
  };

  const LOCAL_PREVIEW_ITEM = {
    id: 'local-item',
    categoryId: 'snacks',
    name: 'Local item',
    description: 'Has a local photo',
    price: 25,
    imageUrl: 'blob://local-preview',
    isAvailable: true,
    minQuantity: null,
    maxQuantity: 20,
  };

  async function seedItems(items: unknown[]): Promise<void> {
    await AsyncStorage.setItem('menu.items.v2', JSON.stringify(items));
  }

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.spyOn(Image, 'prefetch').mockResolvedValue(true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('prefetches remote item photos as soon as items load', async () => {
    await seedItems([PHOTO_ITEM, LOCAL_PREVIEW_ITEM]);

    const tree = await mountProbe(() => undefined);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(Image.prefetch).toHaveBeenCalledWith(REMOTE_PHOTO);
    expect(Image.prefetch).not.toHaveBeenCalledWith('blob://local-preview');

    await act(async () => {
      tree.unmount();
    });
  });

  it('prefetches each remote photo only once across item updates', async () => {
    await seedItems([PHOTO_ITEM]);

    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(Image.prefetch).toHaveBeenCalledTimes(1);

    await act(async () => {
      state.toggleItemAvailability('photo-item');
    });

    expect(Image.prefetch).toHaveBeenCalledTimes(1);

    await act(async () => {
      tree.unmount();
    });
  });
});
