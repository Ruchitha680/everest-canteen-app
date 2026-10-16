import AsyncStorage from '@react-native-async-storage/async-storage';

import type { MenuItem } from '../types';
import { REMOTE_POLL_INTERVAL_MS, subscribeToMenuItems } from './menuStorage';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
}));

const mockFetchRemoteItems = jest.fn();
const mockRemoteSyncEnabled = jest.fn(() => true);

jest.mock('./menuApi', () => ({
  remoteSyncEnabled: () => mockRemoteSyncEnabled(),
  fetchRemoteMenuItems: (...args: unknown[]) => mockFetchRemoteItems(...args),
  pushMenuItemDelete: jest.fn(),
  pushMenuItemPatch: jest.fn(),
  pushNewMenuItem: jest.fn(),
  seedRemoteMenuItems: jest.fn(),
}));

type SseCallbacks = {
  onItems: (items: MenuItem[]) => void;
  onError: () => void;
};

const sseCallbacks: SseCallbacks[] = [];
const mockSubscribeSSE = jest.fn((...args: unknown[]) => {
  sseCallbacks.push({
    onItems: args[0] as (items: MenuItem[]) => void,
    onError: args[1] as () => void,
  });
  return jest.fn();
});
const mockSSESupported = jest.fn(() => true);

jest.mock('./menuRealtime', () => ({
  realtimeMenuSupported: () => false,
  realtimeMenuItemsSSESupported: () => mockSSESupported(),
  subscribeRemoteMenuItemsSSE: (...args: unknown[]) =>
    mockSubscribeSSE(...args),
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

function flushPromises(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('menuStorage native SSE wiring', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    sseCallbacks.length = 0;
    mockGetItem.mockResolvedValue(null);
    mockSetItem.mockResolvedValue(undefined);
  });

  it('subscribes to the SSE channel on Android and pushes full datasets', async () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToMenuItems(handler);

    expect(mockSubscribeSSE).toHaveBeenCalledTimes(1);
    expect(sseCallbacks).toHaveLength(1);

    sseCallbacks[0]!.onItems(SAMPLE_ITEMS);
    await flushPromises();

    expect(mockSetItem).toHaveBeenCalledWith(
      'menu.items.v2',
      JSON.stringify(SAMPLE_ITEMS),
    );
    expect(handler).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it('falls back to the 2-second poll when the SSE channel errors', async () => {
    jest.useFakeTimers();
    try {
      mockFetchRemoteItems.mockResolvedValue(SAMPLE_ITEMS);
      const handler = jest.fn();
      const unsubscribe = subscribeToMenuItems(handler);
      expect(sseCallbacks).toHaveLength(1);

      sseCallbacks[0]!.onError();
      await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS);

      expect(mockFetchRemoteItems).toHaveBeenCalled();
      expect(mockSetItem).toHaveBeenCalledWith(
        'menu.items.v2',
        JSON.stringify(SAMPLE_ITEMS),
      );
      expect(handler).toHaveBeenCalledTimes(1);

      unsubscribe();
    } finally {
      jest.useRealTimers();
    }
  });

  it('falls back to the 2-second poll when the SSE channel is unavailable', async () => {
    jest.useFakeTimers();
    try {
      mockSSESupported.mockReturnValue(false);
      mockFetchRemoteItems.mockResolvedValue(SAMPLE_ITEMS);
      const handler = jest.fn();
      const unsubscribe = subscribeToMenuItems(handler);

      expect(mockSubscribeSSE).not.toHaveBeenCalled();

      await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS);

      expect(mockFetchRemoteItems).toHaveBeenCalled();
      expect(mockSetItem).toHaveBeenCalledWith(
        'menu.items.v2',
        JSON.stringify(SAMPLE_ITEMS),
      );
      expect(handler).toHaveBeenCalledTimes(1);

      unsubscribe();
    } finally {
      jest.useRealTimers();
      mockSSESupported.mockReturnValue(true);
    }
  });
});
