import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ServiceStatus } from '../types';
import {
  fetchAndCacheRemoteCanteenStatus,
  loadCanteenStatus,
  saveCanteenStatus,
  subscribeToCanteenStatus,
  syncCanteenStatusChange,
} from './canteenStatusStorage';
import { REMOTE_POLL_INTERVAL_MS } from './menuStorage';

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

jest.mock('./canteenStatusRealtime', () => ({
  realtimeCanteenStatusSupported: jest.fn(() => false),
  subscribeRemoteCanteenStatusSSE: jest.fn(() => jest.fn()),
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

  it('caches the fetched shared status', async () => {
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

  it('prefers the snapshot channel over polling on web', async () => {
    jest.useFakeTimers();
    let pushStatus: ((status: ServiceStatus) => void) | undefined;
    const stopRealtime = jest.fn();
    mockSubscribeStatus.mockImplementation((onStatus: unknown) => {
      pushStatus = onStatus as (status: ServiceStatus) => void;
      return stopRealtime;
    });
    mockGetItem.mockResolvedValue(null);

    global.fetch = jest.fn();
    const handler = jest.fn();
    const unsubscribe = subscribeToCanteenStatus(handler);

    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS * 3);
    expect(global.fetch).not.toHaveBeenCalled();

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

  it('does NOT start HTTP polling when the snapshot channel errors', async () => {
    jest.useFakeTimers();
    let signalError: (() => void) | undefined;
    mockSubscribeStatus.mockImplementation(
      (_onStatus: unknown, error: unknown) => {
        signalError = error as (() => void) | undefined;
        return jest.fn();
      },
    );
    mockGetItem.mockResolvedValue(JSON.stringify('open'));
    global.fetch = jest.fn();

    const handler = jest.fn();
    const unsubscribe = subscribeToCanteenStatus(handler);

    signalError?.();
    signalError?.();
    // Advance well past the poll interval: a failed web snapshot must not spin
    // up a 2s HTTP poll.
    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS * 10);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();

    unsubscribe();
  });

  it('warns once when the web snapshot subscription itself throws', () => {
    mockSubscribeStatus.mockImplementation(() => {
      throw new Error('firebase down');
    });
    mockGetItem.mockResolvedValue(null);

    expect(() => subscribeToCanteenStatus(jest.fn())).not.toThrow();
    expect(global.fetch).not.toHaveBeenCalled();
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
