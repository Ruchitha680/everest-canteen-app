import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import {
  checkReachability,
  classifyNetInfoState,
  configureReachability,
  verifyOnline,
} from './reachability';

const ORIGINAL_FETCH = global.fetch;
const ORIGINAL_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

function netInfoState(
  isConnected: boolean | null,
  isInternetReachable: boolean | null,
): NetInfoState {
  return {
    type: 'wifi',
    isConnected,
    isInternetReachable,
    details: null,
  } as unknown as NetInfoState;
}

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
  it('configures tuned timeouts and a real reachability test', () => {
    configureReachability();

    expect(NetInfo.configure).toHaveBeenCalledWith({
      reachabilityRequestTimeout: 4000,
      reachabilityShortTimeout: 5000,
      reachabilityLongTimeout: 60000,
      reachabilityTest: expect.any(Function) as () => Promise<boolean>,
    });
  });

  it('regression: the reachability test must not report success unconditionally', async () => {
    configureReachability();

    const options = (NetInfo.configure as jest.Mock).mock.calls[0][0] as {
      reachabilityTest: (response: Response) => Promise<boolean>;
    };

    await expect(
      options.reachabilityTest({ status: 204 } as unknown as Response),
    ).resolves.toBe(true);
    await expect(
      options.reachabilityTest({ status: 404 } as unknown as Response),
    ).resolves.toBe(true);
    await expect(
      options.reachabilityTest({ status: 500 } as unknown as Response),
    ).resolves.toBe(false);
    await expect(
      options.reachabilityTest({ status: 503 } as unknown as Response),
    ).resolves.toBe(false);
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

describe('classifyNetInfoState (014-offline-screen)', () => {
  it('treats a confirmed interface that reached the internet as online', () => {
    expect(classifyNetInfoState(netInfoState(true, true))).toBe('online');
  });

  it('treats a missing network interface as offline', () => {
    expect(classifyNetInfoState(netInfoState(false, false))).toBe('offline');
  });

  it('regression: a failed reachability probe is unproven, not offline', () => {
    expect(classifyNetInfoState(netInfoState(true, false))).toBe('unknown');
  });

  it('treats an undetermined reading as unproven', () => {
    expect(classifyNetInfoState(netInfoState(null, null))).toBe('unknown');
    expect(classifyNetInfoState(netInfoState(true, null))).toBe('unknown');
    expect(classifyNetInfoState(netInfoState(null, false))).toBe('unknown');
  });
});

describe('verifyOnline (014-offline-screen)', () => {
  it('confirms online when the backend answers', async () => {
    (NetInfo.refresh as jest.Mock).mockResolvedValue(
      netInfoState(true, true) as unknown as NetInfoState,
    );

    await expect(verifyOnline()).resolves.toBe(true);
  });

  it('reports offline without probing when there is no interface', async () => {
    (NetInfo.refresh as jest.Mock).mockResolvedValue(
      netInfoState(false, false) as unknown as NetInfoState,
    );
    const fetchSpy = jest.fn(async () => ({ ok: true }) as unknown as Response);
    setFetch(fetchSpy);

    await expect(verifyOnline()).resolves.toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('regression: a failed reachability probe still goes online if the backend answers', async () => {
    (NetInfo.refresh as jest.Mock).mockResolvedValue(
      netInfoState(true, false) as unknown as NetInfoState,
    );

    await expect(verifyOnline()).resolves.toBe(true);
  });

  it('reports offline when connected but the backend is unreachable', async () => {
    (NetInfo.refresh as jest.Mock).mockResolvedValue(
      netInfoState(true, null) as unknown as NetInfoState,
    );
    setFetch(async () => {
      throw new TypeError('Network request failed');
    });

    await expect(verifyOnline()).resolves.toBe(false);
  });

  it('does not probe the empty base URL when the API host is not configured', async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = '';
    (NetInfo.refresh as jest.Mock).mockResolvedValue(
      netInfoState(true, null) as unknown as NetInfoState,
    );
    const fetchSpy = jest.fn(async () => ({ ok: true }) as unknown as Response);
    setFetch(fetchSpy);

    await expect(verifyOnline()).resolves.toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
