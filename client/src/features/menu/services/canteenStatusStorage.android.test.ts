import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ServiceStatus } from '../types';
import { subscribeToCanteenStatus } from './canteenStatusStorage';
import { REMOTE_POLL_INTERVAL_MS } from './menuStorage';

const mockAsyncGetItem = AsyncStorage.getItem as jest.Mock;
const mockAsyncSetItem = AsyncStorage.setItem as jest.Mock;

const mockFetchRemoteStatus = jest.fn();
const mockCanteenStatusSSESupported = jest.fn(() => true);
const mockSubscribeStatusSSE = jest.fn((..._args: unknown[]) => jest.fn());

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
}));

jest.mock('./menuApi', () => ({
  remoteSyncEnabled: () => true,
  fetchRemoteCanteenStatus: (...args: unknown[]) =>
    mockFetchRemoteStatus(...args),
  pushRemoteCanteenStatus: jest.fn(() => Promise.resolve(true)),
}));

jest.mock('./canteenStatusRealtime', () => ({
  realtimeCanteenStatusSupported: () => mockCanteenStatusSSESupported(),
  subscribeRemoteCanteenStatusSSE: (...args: unknown[]) =>
    mockSubscribeStatusSSE(...args),
}));

describe('subscribeToCanteenStatus (android)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAsyncGetItem.mockResolvedValue(null);
    mockAsyncSetItem.mockResolvedValue(undefined);
    mockCanteenStatusSSESupported.mockReturnValue(true);
  });

  it('uses SSE on android and persists pushed statuses', async () => {
    const stopSse = jest.fn();
    let onStatus: ((status: ServiceStatus) => void) | undefined;
    let onError: (() => void) | undefined;
    mockSubscribeStatusSSE.mockImplementation(
      (onStatusCb: unknown, onErrorCb: unknown) => {
        onStatus = onStatusCb as (status: ServiceStatus) => void;
        onError = onErrorCb as () => void;
        return stopSse;
      },
    );

    const handler = jest.fn();
    const unsubscribe = subscribeToCanteenStatus(handler);

    expect(mockSubscribeStatusSSE).toHaveBeenCalledTimes(1);

    onStatus?.('paused');
    const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
    await flush();
    expect(handler).toHaveBeenCalledTimes(1);
    expect(mockAsyncSetItem).toHaveBeenCalledWith(
      'canteen.status.v1',
      JSON.stringify('paused'),
    );

    // A secondary SSE connection failure degrades to the HTTP poll.
    jest.useFakeTimers();
    mockFetchRemoteStatus.mockResolvedValue('open');
    onError?.();
    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS);
    expect(handler).toHaveBeenCalledTimes(2);

    unsubscribe();
    expect(stopSse).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('falls back to the HTTP poll when SSE reaches an error twice', async () => {
    jest.useFakeTimers();
    let onError: (() => void) | undefined;
    mockSubscribeStatusSSE.mockImplementation(
      (_onStatusCb: unknown, onErrorCb: unknown) => {
        onError = onErrorCb as () => void;
        return jest.fn();
      },
    );
    mockFetchRemoteStatus.mockResolvedValue('open');

    const handler = jest.fn();
    const unsubscribe = subscribeToCanteenStatus(handler);

    onError?.();
    onError?.();
    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS);
    expect(handler).toHaveBeenCalledTimes(1);

    unsubscribe();
    jest.useRealTimers();
  });

  it('falls back to the HTTP poll when SSE is unsupported', async () => {
    jest.useFakeTimers();
    mockCanteenStatusSSESupported.mockReturnValue(false);
    mockFetchRemoteStatus.mockResolvedValue('open');

    const handler = jest.fn();
    const unsubscribe = subscribeToCanteenStatus(handler);

    // Advance a poll tick: previous null, remote open -> notify.
    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(mockFetchRemoteStatus).toHaveBeenCalledTimes(1);

    // Same value as previous tick: no notification.
    mockAsyncGetItem.mockResolvedValue(JSON.stringify('open'));
    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS);
    expect(handler).toHaveBeenCalledTimes(1);

    // Stopped after unsubscribe: no further work.
    unsubscribe();
    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS * 2);
    expect(handler).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('keeps silent while the remote fetch is unavailable', async () => {
    jest.useFakeTimers();
    mockCanteenStatusSSESupported.mockReturnValue(false);
    mockFetchRemoteStatus.mockResolvedValue(null);

    const handler = jest.fn();
    const unsubscribe = subscribeToCanteenStatus(handler);

    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS * 2);
    expect(handler).not.toHaveBeenCalled();

    unsubscribe();
    jest.useRealTimers();
  });

  it('starts polling immediately when the SSE subscribe throws', async () => {
    jest.useFakeTimers();
    mockSubscribeStatusSSE.mockImplementation(() => {
      throw new Error('sse down');
    });
    mockFetchRemoteStatus.mockResolvedValue('paused');

    const handler = jest.fn();
    const unsubscribe = subscribeToCanteenStatus(handler);

    await jest.advanceTimersByTimeAsync(REMOTE_POLL_INTERVAL_MS);
    expect(handler).toHaveBeenCalledTimes(1);

    unsubscribe();
    jest.useRealTimers();
  });
});
