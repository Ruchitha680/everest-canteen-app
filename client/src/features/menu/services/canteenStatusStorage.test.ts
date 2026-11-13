import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ServiceStatus } from '../types';
import {
  fetchAndCacheRemoteCanteenStatus,
  loadCanteenStatus,
  saveCanteenStatus,
  subscribeToCanteenStatus,
  syncCanteenStatusChange,
} from './canteenStatusStorage';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

const mockSubscribeStatus = jest.fn((..._args: unknown[]) => jest.fn());

jest.mock('./menuRealtime', () => ({
  subscribeRemoteCanteenStatus: (...args: unknown[]) =>
    mockSubscribeStatus(...args),
}));

const mockGetItem = AsyncStorage.getItem as jest.Mock;
const mockSetItem = AsyncStorage.setItem as jest.Mock;

describe('loadCanteenStatus / saveCanteenStatus', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns null when nothing is stored', async () => {
    mockGetItem.mockResolvedValue(null);

    await expect(loadCanteenStatus()).resolves.toBeNull();
  });

  it('round-trips a stored status', async () => {
    mockGetItem.mockResolvedValue(JSON.stringify('paused'));

    await expect(loadCanteenStatus()).resolves.toBe('paused');

    mockSetItem.mockResolvedValue(undefined);
    await saveCanteenStatus('open');
    expect(mockSetItem).toHaveBeenCalledWith(
      'canteen.status.v1',
      JSON.stringify('open'),
    );
  });

  it('returns null for corrupt or unknown values', async () => {
    mockGetItem.mockResolvedValue('{not-json');
    await expect(loadCanteenStatus()).resolves.toBeNull();

    mockGetItem.mockResolvedValue(JSON.stringify('closed'));
    await expect(loadCanteenStatus()).resolves.toBeNull();
  });
});

describe('shared-store status sync (remote sync on)', () => {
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

  it('caches the fetched shared status once at startup', async () => {
    mockGetItem.mockResolvedValue(null);
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'paused' }),
    });

    await expect(fetchAndCacheRemoteCanteenStatus()).resolves.toBe('paused');
    expect(mockSetItem).toHaveBeenCalledWith(
      'canteen.status.v1',
      JSON.stringify('paused'),
    );
  });

  it('pushes toggles to the API without throwing when offline', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));

    await expect(syncCanteenStatusChange('paused')).resolves.toBeUndefined();
    expect(global.fetch).toHaveBeenCalledWith(
      'http://api.test/api/v1/canteen/status',
      expect.objectContaining({ method: 'PUT' }),
    );
  });

  it('caches live status before notifying the handler', async () => {
    let pushStatus: ((status: ServiceStatus) => void) | undefined;
    const stopRealtime = jest.fn();
    mockSubscribeStatus.mockImplementation((onStatus: unknown) => {
      pushStatus = onStatus as (status: ServiceStatus) => void;
      return stopRealtime;
    });
    mockSetItem.mockResolvedValue(undefined);

    const handler = jest.fn();
    const unsubscribe = subscribeToCanteenStatus(handler);

    pushStatus?.('paused');
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(handler).toHaveBeenCalledTimes(1);
    expect(mockSetItem).toHaveBeenCalledWith(
      'canteen.status.v1',
      JSON.stringify('paused'),
    );

    unsubscribe();
    expect(stopRealtime).toHaveBeenCalledTimes(1);
  });

  it('warns when the snapshot subscription itself throws', () => {
    mockSubscribeStatus.mockImplementation(() => {
      throw new Error('firebase down');
    });

    expect(() => subscribeToCanteenStatus(jest.fn())).not.toThrow();
  });
});

describe('subscribeToCanteenStatus storage events', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('notifies the handler when another tab writes the status key', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToCanteenStatus(handler);

    window.dispatchEvent(
      new StorageEvent('storage', { key: 'canteen.status.v1' }),
    );

    expect(handler).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('ignores unrelated keys and stops after unsubscribing', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToCanteenStatus(handler);

    window.dispatchEvent(new StorageEvent('storage', { key: 'other.key' }));
    expect(handler).not.toHaveBeenCalled();

    unsubscribe();
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'canteen.status.v1' }),
    );
    expect(handler).not.toHaveBeenCalled();
  });
});
