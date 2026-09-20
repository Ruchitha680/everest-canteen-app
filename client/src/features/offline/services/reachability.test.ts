import NetInfo from '@react-native-community/netinfo';
import { checkReachability } from './reachability';

const ORIGINAL_FETCH = global.fetch;
const ORIGINAL_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

function setFetch(
  impl?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
) {
  global.fetch = (impl ?? jest.fn()) as unknown as typeof fetch;
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_BASE_URL = 'http://test-api';
  (NetInfo.refresh as jest.Mock).mockResolvedValue({
    type: 'wifi',
    isConnected: true,
    isInternetReachable: true,
  });
  setFetch(async () => ({ ok: true, status: 200 }) as unknown as Response);
});

afterEach(() => {
  global.fetch = ORIGINAL_FETCH;
  jest.useRealTimers();
  jest.clearAllMocks();
  if (ORIGINAL_BASE_URL === undefined) {
    delete process.env.EXPO_PUBLIC_API_BASE_URL;
  } else {
    process.env.EXPO_PUBLIC_API_BASE_URL = ORIGINAL_BASE_URL;
  }
});

describe('checkReachability (014-offline-screen)', () => {
  it('resolves true when NetInfo refresh reports online even if the ping fails', async () => {
    setFetch(async () => {
      throw new TypeError('Network request failed');
    });

    await expect(checkReachability()).resolves.toBe(true);
  });

  it('resolves true when the ping resolves even if NetInfo reports offline', async () => {
    (NetInfo.refresh as jest.Mock).mockResolvedValue({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });

    await expect(checkReachability()).resolves.toBe(true);
  });

  it('resolves true when the ping resolves with an HTTP error status', async () => {
    (NetInfo.refresh as jest.Mock).mockResolvedValue({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });
    setFetch(async () => ({ ok: false, status: 500 }) as unknown as Response);

    await expect(checkReachability()).resolves.toBe(true);
  });

  it('resolves false when NetInfo is offline and the ping fails', async () => {
    (NetInfo.refresh as jest.Mock).mockResolvedValue({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });
    setFetch(async () => {
      throw new TypeError('Network request failed');
    });

    await expect(checkReachability()).resolves.toBe(false);
  });

  it('resolves false when the ping times out and NetInfo is offline', async () => {
    jest.useFakeTimers();
    (NetInfo.refresh as jest.Mock).mockResolvedValue({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });
    setFetch((_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new Error('Aborted')),
        );
      });
    });

    const promise = checkReachability();
    jest.advanceTimersByTime(5000);

    await expect(promise).resolves.toBe(false);
  });
});
