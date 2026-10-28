import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { MenuItem } from '../types';
import {
  fetchAndCacheRemoteItems,
  loadMenuItems,
  saveMenuItems,
  seedRemoteMenuIfFirstRun,
  subscribeToMenuItems,
  syncCreatedItem,
} from './menuStorage';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

const mockSubscribeRemoteMenu = jest.fn((..._args: unknown[]) => jest.fn());

jest.mock('./menuRealtime', () => ({
  subscribeRemoteMenu: (...args: unknown[]) => mockSubscribeRemoteMenu(...args),
}));

const mockGetItem = AsyncStorage.getItem as jest.Mock;
const mockSetItem = AsyncStorage.setItem as jest.Mock;

const SAMPLE_ITEMS: MenuItem[] = [
  {
    id: 'breakfast-aloo-paratha',
    categoryId: 'breakfast',
    name: 'Aloo Paratha',
    description: 'Single piece, served with curd.',
    price: 20,
    imageUrl:
      'https://firebasestorage.googleapis.com/v0/b/canteen-bucket/o/menu-items%2Fbreakfast-aloo-paratha.jpg?alt=media',
    isAvailable: true,
    minQuantity: null,
    maxQuantity: 20,
  },
];

describe('loadMenuItems', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns null when nothing is stored', async () => {
    mockGetItem.mockResolvedValue(null);

    await expect(loadMenuItems()).resolves.toBeNull();
  });

  it('returns the parsed item list when stored data is valid', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify(SAMPLE_ITEMS));

    await expect(loadMenuItems()).resolves.toEqual(SAMPLE_ITEMS);
  });

  it('returns null when the stored value is not valid JSON', async () => {
    mockGetItem.mockResolvedValue('{not-json');

    await expect(loadMenuItems()).resolves.toBeNull();
  });

  it('returns null when the stored value is not an array', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify({ items: [] }));

    await expect(loadMenuItems()).resolves.toBeNull();
  });

  it('defaults legacy items without a maxQuantity to the fallback ceiling', async () => {
    const legacy = [
      {
        id: 'legacy-item',
        categoryId: 'breakfast',
        name: 'Legacy',
        price: 10,
        isAvailable: true,
        minQuantity: null,
      },
    ];
    mockGetItem.mockResolvedValue(JSON.stringify(legacy));

    const items = await loadMenuItems();
    const [item] = items ?? [];

    expect(item?.maxQuantity).toBe(20);
  });

  it('preserves an explicit nullable maxQuantity', async () => {
    const unbounded = [{ ...SAMPLE_ITEMS[0], maxQuantity: null }];
    mockGetItem.mockResolvedValue(JSON.stringify(unbounded));

    const items = await loadMenuItems();
    const [item] = items ?? [];

    expect(item?.maxQuantity).toBeNull();
  });
});

describe('saveMenuItems', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('writes the JSON-encoded list under the storage key', async () => {
    mockSetItem.mockResolvedValue(undefined);

    await saveMenuItems(SAMPLE_ITEMS);

    expect(mockSetItem).toHaveBeenCalledWith(
      'menu.items.v2',
      JSON.stringify(SAMPLE_ITEMS),
    );
  });

  it('drops local file and blob image URIs before writing', async () => {
    mockSetItem.mockResolvedValue(undefined);
    const local: MenuItem[] = [
      { ...(SAMPLE_ITEMS[0] as MenuItem), imageUrl: 'file:///tmp/photo.jpg' },
      { ...(SAMPLE_ITEMS[0] as MenuItem), id: 'other', imageUrl: 'blob:abc' },
    ];

    await saveMenuItems(local);

    const [, raw] = mockSetItem.mock.calls[0] as [string, string];
    expect(JSON.parse(raw)).toEqual([
      { ...local[0], imageUrl: null },
      { ...local[1], imageUrl: null },
    ]);
  });

  it('does not throw when the write fails', async () => {
    mockSetItem.mockRejectedValue(new Error('storage full'));

    await expect(saveMenuItems(SAMPLE_ITEMS)).resolves.toBeUndefined();
  });
});

describe('subscribeToMenuItems', () => {
  const ORIGINAL_SYNC = process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
  });

  afterEach(() => {
    if (ORIGINAL_SYNC === undefined) {
      delete process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
    } else {
      process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = ORIGINAL_SYNC;
    }
  });

  it('notifies the handler when another tab writes the menu key', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToMenuItems(handler);

    window.dispatchEvent(new StorageEvent('storage', { key: 'menu.items.v2' }));

    expect(handler).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('ignores writes to unrelated keys and stops after unsubscribing', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToMenuItems(handler);

    window.dispatchEvent(new StorageEvent('storage', { key: 'other.key' }));
    expect(handler).not.toHaveBeenCalled();

    unsubscribe();
    window.dispatchEvent(new StorageEvent('storage', { key: 'menu.items.v2' }));
    expect(handler).not.toHaveBeenCalled();
  });

  it('does not subscribe when remote sync is off', () => {
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'off';

    subscribeToMenuItems(jest.fn());

    expect(mockSubscribeRemoteMenu).not.toHaveBeenCalled();
  });

  it('caches snapshot items before notifying the handler', async () => {
    let pushUpdate: ((items: MenuItem[]) => void) | undefined;
    const stopRealtime = jest.fn();
    mockSubscribeRemoteMenu.mockImplementation((onItems: unknown) => {
      pushUpdate = onItems as (items: MenuItem[]) => void;
      return stopRealtime;
    });
    mockSetItem.mockResolvedValue(undefined);

    const handler = jest.fn();
    const unsubscribe = subscribeToMenuItems(handler);

    pushUpdate?.([SAMPLE_ITEMS[0] as MenuItem]);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(handler).toHaveBeenCalledTimes(1);
    expect(mockSetItem).toHaveBeenCalledWith(
      'menu.items.v2',
      JSON.stringify(SAMPLE_ITEMS),
    );

    unsubscribe();
    expect(stopRealtime).toHaveBeenCalledTimes(1);
  });

  it('subscribes to the snapshot on native platforms too', () => {
    const originalOS = Platform.OS;
    Platform.OS = 'android';

    subscribeToMenuItems(jest.fn());

    Platform.OS = originalOS;

    expect(mockSubscribeRemoteMenu).toHaveBeenCalledTimes(1);
  });

  it('warns when the snapshot reports an error', () => {
    let signalError: (() => void) | undefined;
    mockSubscribeRemoteMenu.mockImplementation(
      (_onItems: unknown, error: unknown) => {
        signalError = error as (() => void) | undefined;
        return jest.fn();
      },
    );

    subscribeToMenuItems(jest.fn());

    expect(() => signalError?.()).not.toThrow();
  });
});

describe('shared-store sync (remote sync on)', () => {
  const ORIGINAL_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;
  const ORIGINAL_SYNC = process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://api.test';
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
  });

  afterEach(() => {
    if (ORIGINAL_BASE_URL === undefined) {
      delete process.env.EXPO_PUBLIC_API_BASE_URL;
    } else {
      process.env.EXPO_PUBLIC_API_BASE_URL = ORIGINAL_BASE_URL;
    }
    if (ORIGINAL_SYNC === undefined) {
      delete process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
    } else {
      process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = ORIGINAL_SYNC;
    }
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('caches the fetched shared list once at startup', async () => {
    mockGetItem.mockResolvedValue(null);
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: SAMPLE_ITEMS }),
    });

    await expect(fetchAndCacheRemoteItems()).resolves.toEqual(SAMPLE_ITEMS);
    expect(mockSetItem).toHaveBeenCalledWith(
      'menu.items.v2',
      JSON.stringify(SAMPLE_ITEMS),
    );
  });

  it('pushes created items to the API without throwing when offline', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));

    await expect(syncCreatedItem(SAMPLE_ITEMS[0] as MenuItem)).resolves.toBe(
      false,
    );
    expect(global.fetch).toHaveBeenCalledWith(
      'http://api.test/api/v1/menu/items',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('seeds once, sets the flag, and skips on later launches', async () => {
    const store = new Map<string, string>();
    mockGetItem.mockImplementation(
      async (key: string) => store.get(key) ?? null,
    );
    mockSetItem.mockImplementation(async (key: string, value: string) => {
      store.set(key, value);
    });

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ added: 2, skipped: 0 }),
    });
    global.fetch = fetchMock;

    await seedRemoteMenuIfFirstRun(SAMPLE_ITEMS);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/api/v1/menu/seed',
      expect.objectContaining({ method: 'POST' }),
    );

    await seedRemoteMenuIfFirstRun(SAMPLE_ITEMS);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
