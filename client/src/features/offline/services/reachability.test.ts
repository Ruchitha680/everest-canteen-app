import NetInfo from '@react-native-community/netinfo';
import { checkReachability, configureReachability } from './reachability';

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

describe('configureReachability (014-offline-screen)', () => {
  it('configures tuned timeouts and a lenient reachability test', () => {
    configureReachability();

    expect(NetInfo.configure).toHaveBeenCalledWith({
      reachabilityRequestTimeout: 4000,
      reachabilityShortTimeout: 5000,
      reachabilityLongTimeout: 60000,
      reachabilityTest: expect.any(Function) as () => Promise<boolean>,
    });
  });

  it('treats any HTTP response as reachable, not just 200s', async () => {
    configureReachability();

    const options = (NetInfo.configure as jest.Mock).mock.calls[0][0] as {
      reachabilityTest: (response: Response) => Promise<boolean>;
    };

    await expect(
      options.reachabilityTest({ status: 204 } as unknown as Response),
    ).resolves.toBe(true);
    await expect(
      options.reachabilityTest({ status: 500 } as unknown as Response),
    ).resolves.toBe(true);
  });
});

describe('checkReachability (014-offline-screen)', () => {
  it('resolves true when NetInfo is positive and the backend probe succeeds', async () => {
    await expect(checkReachability()).resolves.toBe(true);
  });

  it('resolves true when the backend probe succeeds despite unknown reachability', async () => {
    (NetInfo.refresh as jest.Mock).mockResolvedValue({
      type: 'wifi',
      isConnected: true,
      isInternetReachable: null,
    });

    await expect(checkReachability()).resolves.toBe(true);
  });

  it('resolves true when the backend probe resolves with an HTTP error status', async () => {
    setFetch(async () => ({ ok: false, status: 500 }) as unknown as Response);

    await expect(checkReachability()).resolves.toBe(true);
  });

  it('regression: resolves false when NetInfo looks positive but the backend probe fails', async () => {
    setFetch(async () => {
      throw new TypeError('Network request failed');
    });

    await expect(checkReachability()).resolves.toBe(false);
  });

  it('resolves false when reachability is unknown, not just offline', async () => {
    (NetInfo.refresh as jest.Mock).mockResolvedValue({
      type: 'wifi',
      isConnected: true,
      isInternetReachable: null,
    });
    setFetch(async () => {
      throw new TypeError('Network request failed');
    });

    await expect(checkReachability()).resolves.toBe(false);
  });

  it('fails fast without pinging when NetInfo is disconnected', async () => {
    (NetInfo.refresh as jest.Mock).mockResolvedValue({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });
    const fetchSpy = jest.fn(async () => ({ ok: true }) as unknown as Response);
    setFetch(fetchSpy);

    await expect(checkReachability()).resolves.toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('fails fast without pinging when connected but internet is unreachable', async () => {
    (NetInfo.refresh as jest.Mock).mockResolvedValue({
      type: 'wifi',
      isConnected: true,
      isInternetReachable: false,
    });
    const fetchSpy = jest.fn(async () => ({ ok: true }) as unknown as Response);
    setFetch(fetchSpy);

    await expect(checkReachability()).resolves.toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('resolves false when the backend probe times out', async () => {
    jest.useFakeTimers();
    (NetInfo.refresh as jest.Mock).mockResolvedValue({
      type: 'wifi',
      isConnected: true,
      isInternetReachable: null,
    });
    setFetch((_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new Error('Aborted')),
        );
      });
    });

    const promise = checkReachability();
    await jest.advanceTimersByTimeAsync(5000);

    await expect(promise).resolves.toBe(false);
  });
});
