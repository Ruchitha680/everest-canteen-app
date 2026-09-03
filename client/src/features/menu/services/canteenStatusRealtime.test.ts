jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
}));

jest.mock('../../menu/services/menuApi', () => ({
  remoteSyncEnabled: jest.fn(() => true),
}));

jest.mock('../../../services/registrationApi', () => ({
  apiBaseUrl: jest.fn(() => 'http://api.test'),
}));

import {
  realtimeCanteenStatusSupported,
  subscribeRemoteCanteenStatusSSE,
} from './canteenStatusRealtime';

describe('canteenStatusRealtime', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reports realtime as supported on Android with remote sync on', () => {
    expect(realtimeCanteenStatusSupported()).toBe(true);
  });

  describe('subscribeRemoteCanteenStatusSSE', () => {
    let capturedInit: RequestInit | undefined;
    let readResolve:
      ((value: { done: boolean; value?: Uint8Array }) => void) | null = null;

    beforeEach(() => {
      readResolve = null;

      global.fetch = jest.fn(async (_url: string, init?: RequestInit) => {
        capturedInit = init;
        return {
          ok: true,
          body: {
            getReader: () => ({
              read: jest.fn(
                () =>
                  new Promise<{ done: boolean; value?: Uint8Array }>((res) => {
                    readResolve = res;
                  }),
              ),
              cancel: jest.fn(),
            }),
          },
        };
      }) as jest.Mock;
    });

    afterEach(() => {
      delete (global as { fetch?: unknown }).fetch;
    });

    it('opens an SSE connection to the stream endpoint', async () => {
      if (readResolve) {
        readResolve({ done: true });
      }
      subscribeRemoteCanteenStatusSSE(jest.fn());

      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(global.fetch).toHaveBeenCalledWith(
        'http://api.test/api/v1/canteen/status/stream',
        expect.any(Object),
      );
    });

    it('delivers parsed status events to the callback', async () => {
      const onStatus = jest.fn();
      subscribeRemoteCanteenStatusSSE(onStatus);

      await new Promise((resolve) => setTimeout(resolve, 0));

      // Simulate receiving an SSE data frame
      const sseChunk = Buffer.from('data: {"status":"paused"}\n\n');
      if (readResolve) {
        readResolve({ done: false, value: new Uint8Array(sseChunk) });
      }

      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(onStatus).toHaveBeenCalledWith('paused');
    });

    it('calls onError when fetch fails', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('network'));

      const onError = jest.fn();
      subscribeRemoteCanteenStatusSSE(jest.fn(), onError);

      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(onError).toHaveBeenCalledTimes(1);
    });

    it('calls onError when response is not ok', async () => {
      global.fetch = jest.fn().mockResolvedValue({ ok: false, body: null });

      const onError = jest.fn();
      subscribeRemoteCanteenStatusSSE(jest.fn(), onError);

      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(onError).toHaveBeenCalledTimes(1);
    });

    it('returns unsubscribe function that aborts the fetch', async () => {
      if (readResolve) {
        readResolve({ done: true });
      }
      const unsubscribe = subscribeRemoteCanteenStatusSSE(jest.fn());

      await new Promise((resolve) => setTimeout(resolve, 0));

      unsubscribe();

      expect(capturedInit?.signal?.aborted).toBe(true);
    });

    it('ignores keepalive comments and non-data lines', async () => {
      const onStatus = jest.fn();
      subscribeRemoteCanteenStatusSSE(onStatus);

      await new Promise((resolve) => setTimeout(resolve, 0));

      const sseChunk = Buffer.from(
        ':keepalive\n\ndata: {"status":"open"}\n\n:keepalive\n\n',
      );
      if (readResolve) {
        readResolve({ done: false, value: new Uint8Array(sseChunk) });
      }

      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(onStatus).toHaveBeenCalledTimes(1);
      expect(onStatus).toHaveBeenCalledWith('open');
    });
  });
});
