import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { MenuItem } from '../types';
import {
  REMOTE_POLL_INTERVAL_MS,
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
const mockRealtimeSupported = jest.fn(() => false);

jest.mock('./menuRealtime', () => ({
  realtimeMenuSupported: () => mockRealtimeSupported(),
  subscribeRemoteMenu: (...args: unknown[]) => mockSubscribeRemoteMenu(...args),
  realtimeMenuItemsSSESupported: () => false,
  subscribeRemoteMenuItemsSSE: (...args: unknown[]) =>
    mockSubscribeRemoteMenu(...args),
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

  it('is a no-op subscription on native platforms', () => {
    const originalOS = Platform.OS;
    Platform.OS = 'android';
    const handler = jest.fn();

    const unsubscribe = subscribeToMenuItems(handler);
    unsubscribe();
    Platform.OS = originalOS;

    expect(handler).not.toHaveBeenCalled();
  });
});

describe('shared-store sync (remote sync on)', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://api.test';
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('caches the fetched shared list', async () => {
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

  it('polls the shared store and notifies only when data changed', async () => {
    jest.useFakeTimers();
    let remotePayload: unknown = { items: SAMPLE_ITEMS };
    global.fetch = jest.fn().mockImplementation(async () => ({
      ok: true,
      json: async () => remotePayload,
    }));
    mockGetItem.mockImplementation(async (key: string) =>
      key === 'menu.items.v2' ? JSON.stringify(SAMPLE_ITEMS) : null,
    );

    const handler = jest.fn();
    const unsubscribe = subscribeToMenuItems(handler);

    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS);
    expect(handler).not.toHaveBeenCalled();

    remotePayload = { items: [{ ...SAMPLE_ITEMS[0], price: 99 }] };
    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(mockSetItem).toHaveBeenCalledWith(
      'menu.items.v2',
      JSON.stringify([{ ...SAMPLE_ITEMS[0], price: 99 }]),
    );

    unsubscribe();
    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS * 3);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('prefers the Firestore subscription over polling on web', async () => {
    jest.useFakeTimers();
    mockRealtimeSupported.mockReturnValue(true);
    let pushUpdate: ((items: MenuItem[]) => void) | undefined;
    const stopRealtime = jest.fn();
    mockSubscribeRemoteMenu.mockImplementation((onItems: unknown) => {
      pushUpdate = onItems as (items: MenuItem[]) => void;
      return stopRealtime;
    });
    mockGetItem.mockResolvedValue(null);

    global.fetch = jest.fn();
    const handler = jest.fn();
    const unsubscribe = subscribeToMenuItems(handler);

    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS * 3);
    expect(global.fetch).not.toHaveBeenCalled();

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

  it('does NOT start HTTP polling when the snapshot channel errors', async () => {
    jest.useFakeTimers();
    mockRealtimeSupported.mockReturnValue(true);
    let signalError: (() => void) | undefined;
    mockSubscribeRemoteMenu.mockImplementation(
      (_onItems: unknown, error: unknown) => {
        signalError = error as (() => void) | undefined;
        return jest.fn();
      },
    );
    mockGetItem.mockResolvedValue(JSON.stringify([]));

    global.fetch = jest.fn();
    const handler = jest.fn();
    const unsubscribe = subscribeToMenuItems(handler);

    signalError?.();
    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS * 10);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();

    unsubscribe();
  });
});
