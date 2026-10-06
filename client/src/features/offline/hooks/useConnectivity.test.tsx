import { act } from 'react';
import renderer from 'react-test-renderer';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { emitNetworkRequestFailed } from '../../../services/api/networkEvents';
import { useConnectivity } from './useConnectivity';

const mockVerifyOnline = jest.fn();

jest.mock('../services/reachability', () => {
  const actual = jest.requireActual('../services/reachability');
  return {
    ...actual,
    verifyOnline: () => mockVerifyOnline(),
  };
});

type HookState = ReturnType<typeof useConnectivity>;

const mountedHarnesses: Array<() => void> = [];

function createHarness() {
  let latest!: HookState;
  let instance: renderer.ReactTestRenderer | undefined;
  function Probe() {
    latest = useConnectivity();
    return null;
  }
  const render = async () => {
    await act(async () => {
      instance = renderer.create(<Probe />);
    });
  };
  const unmount = () => {
    act(() => {
      instance?.unmount();
    });
    instance = undefined;
  };
  mountedHarnesses.push(unmount);
  return {
    get state(): HookState {
      return latest;
    },
    render,
    unmount: async () => {
      await act(async () => {
        instance?.unmount();
      });
      instance = undefined;
    },
  };
}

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

function netInfoListener(): (s: NetInfoState) => void {
  const calls = (NetInfo.addEventListener as jest.Mock).mock.calls;
  return calls[calls.length - 1][0];
}

async function emitSnapshot(s: NetInfoState): Promise<void> {
  await act(async () => {
    netInfoListener()(s);
  });
}

const ONLINE: NetInfoState = netInfoState(true, true);
const WIFI_NO_INTERNET: NetInfoState = netInfoState(true, false);
const DISCONNECTED: NetInfoState = netInfoState(false, false);
const UNKNOWN: NetInfoState = netInfoState(null, null);

describe('useConnectivity (014-offline-screen)', () => {
  const originalOS = Platform.OS;
  const originalDocument = Object.getOwnPropertyDescriptor(
    globalThis,
    'document',
  );

  beforeEach(() => {
    jest.useFakeTimers();
    mockVerifyOnline.mockReset();
    mockVerifyOnline.mockResolvedValue(false);
    (NetInfo.fetch as jest.Mock).mockClear();
    (NetInfo.addEventListener as jest.Mock).mockClear();
    (NetInfo.refresh as jest.Mock).mockClear();
    (NetInfo.configure as jest.Mock).mockClear();
    (NetInfo.fetch as jest.Mock).mockResolvedValue(
      netInfoState(true, true) as unknown as NetInfoState,
    );
    (NetInfo.refresh as jest.Mock).mockResolvedValue(
      netInfoState(true, true) as unknown as NetInfoState,
    );
    (NetInfo.addEventListener as jest.Mock).mockImplementation(() => jest.fn());
    (AppState.addEventListener as jest.Mock).mockClear();
    (AppState.addEventListener as jest.Mock).mockImplementation(
      () => undefined,
    );
  });

  afterEach(() => {
    for (const unmount of mountedHarnesses.splice(0)) {
      unmount();
    }
    (Platform as { OS: string }).OS = originalOS;
    if (originalDocument) {
      Object.defineProperty(globalThis, 'document', originalDocument);
    } else {
      delete (globalThis as unknown as Record<string, unknown>).document;
    }
  });

  const advanceSettle = async () => {
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
  };

  // The request-failure path is two hops: the coalescing window elapses first,
  // the resulting NetInfo refresh resolves in a microtask, and only then is the
  // settle window scheduled. Each hop needs its own advance.
  const advanceNetworkCheck = async () => {
    await act(async () => {
      jest.advanceTimersByTime(1100);
    });
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
  };

  it('starts optimistic — a null reading is not treated as offline', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue(
      UNKNOWN as unknown as NetInfoState,
    );
    const harness = createHarness();
    await harness.render();

    expect(harness.state.isOffline).toBe(false);
    // Undecided, so the app stays on its loading screen rather than rendering a
    // screen that might turn out to be wrong.
    expect(harness.state.isPending).toBe(true);
  });

  it('stays undetermined until the first NetInfo reading arrives', async () => {
    let resolveFetch!: (s: NetInfoState) => void;
    (NetInfo.fetch as jest.Mock).mockImplementation(
      () =>
        new Promise<NetInfoState>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const harness = createHarness();
    await harness.render();

    expect(harness.state.isPending).toBe(true);

    await act(async () => {
      resolveFetch(ONLINE);
      await Promise.resolve();
    });

    expect(harness.state.isPending).toBe(false);
    expect(harness.state.isOffline).toBe(false);
  });

  it('regression: a reload stays undecided rather than rendering the app while the backend is unverified', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue(
      DISCONNECTED as unknown as NetInfoState,
    );
    const harness = createHarness();
    await harness.render();

    // The first reading on a reload is NetInfo's cached pre-reload value, so
    // it must never latch the gate on its own. Until the probe decides we must
    // also stay pending: rendering the app here is what made the Menu screen
    // flash before the Offline screen appeared on an offline reload.
    expect(mockVerifyOnline).not.toHaveBeenCalled();
    expect(harness.state.isOffline).toBe(false);
    expect(harness.state.isPending).toBe(true);
  });

  it('regression: a reload that verifies as online never shows the Offline screen', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue(
      DISCONNECTED as unknown as NetInfoState,
    );
    mockVerifyOnline.mockResolvedValue(true);
    const harness = createHarness();
    await harness.render();

    await advanceSettle();

    expect(mockVerifyOnline).toHaveBeenCalled();
    expect(harness.state.isOffline).toBe(false);
  });

  it('goes offline after the settle window and a failed verification when the connection drops', async () => {
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    expect(harness.state.isOffline).toBe(false);

    await advanceSettle();
    expect(harness.state.isOffline).toBe(true);
  });

  it('regression: a repeated negative reading does not drop an already-visible Offline screen', async () => {
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    await advanceSettle();
    expect(harness.state.isOffline).toBe(true);

    // Try Again calls NetInfo.refresh(), which re-delivers the same negative
    // reading. The gate must survive it instead of briefly unmounting.
    await emitSnapshot(DISCONNECTED);
    expect(harness.state.isOffline).toBe(true);

    await advanceSettle();
    expect(harness.state.isOffline).toBe(true);
  });

  it('recovers instantly on a positive reading without probing', async () => {
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    await advanceSettle();
    expect(harness.state.isOffline).toBe(true);

    mockVerifyOnline.mockClear();
    await emitSnapshot(ONLINE);
    expect(harness.state.isOffline).toBe(false);
    expect(mockVerifyOnline).not.toHaveBeenCalled();
  });

  it('does not flicker on a transient drop that recovers before the settle window', async () => {
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    await emitSnapshot(ONLINE);
    await advanceSettle();

    expect(harness.state.isOffline).toBe(false);
    expect(mockVerifyOnline).not.toHaveBeenCalled();
  });

  it('regression: Wi-Fi without internet is unproven, not offline, until the backend confirms', async () => {
    // The classic false positive: the platform's reachability probe failed but
    // the backend is perfectly reachable (captive portal, corporate proxy, VPN).
    mockVerifyOnline.mockResolvedValue(true);
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(WIFI_NO_INTERNET);
    await advanceSettle();

    expect(mockVerifyOnline).toHaveBeenCalled();
    expect(harness.state.isOffline).toBe(false);
  });

  it('shows offline for Wi-Fi without internet once the backend is unreachable too', async () => {
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(WIFI_NO_INTERNET);
    await advanceSettle();

    expect(harness.state.isOffline).toBe(true);
  });

  it('stays online when the verification itself fails', async () => {
    mockVerifyOnline.mockRejectedValue(new Error('probe blew up'));
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    await advanceSettle();

    expect(harness.state.isOffline).toBe(false);
  });

  it('regression: a rejected verification does not drop a visible Offline screen', async () => {
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    await advanceSettle();
    expect(harness.state.isOffline).toBe(true);

    // NetInfo.refresh() itself rejecting must not be read as proof of service.
    mockVerifyOnline.mockRejectedValue(new Error('probe blew up'));
    await emitSnapshot(DISCONNECTED);
    await advanceSettle();

    expect(harness.state.isOffline).toBe(true);
  });

  it('ignores a single request failure while NetInfo still reads online', async () => {
    const harness = createHarness();
    await harness.render();
    (NetInfo.refresh as jest.Mock).mockResolvedValue(
      ONLINE as unknown as NetInfoState,
    );

    await act(async () => {
      emitNetworkRequestFailed();
    });
    await advanceSettle();

    expect(harness.state.isOffline).toBe(false);
  });

  it('goes offline after the settle window when a request failure is confirmed by NetInfo', async () => {
    const harness = createHarness();
    await harness.render();
    (NetInfo.refresh as jest.Mock).mockResolvedValue(
      DISCONNECTED as unknown as NetInfoState,
    );

    await act(async () => {
      emitNetworkRequestFailed();
    });
    expect(harness.state.isOffline).toBe(false);

    await advanceNetworkCheck();
    expect(harness.state.isOffline).toBe(true);
  });

  it('coalesces a burst of request failures into a single connectivity refresh', async () => {
    const harness = createHarness();
    await harness.render();
    (NetInfo.refresh as jest.Mock).mockResolvedValue(
      ONLINE as unknown as NetInfoState,
    );
    (NetInfo.refresh as jest.Mock).mockClear();

    await act(async () => {
      emitNetworkRequestFailed();
      emitNetworkRequestFailed();
      emitNetworkRequestFailed();
    });
    expect(NetInfo.refresh).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1500);
    });

    expect(NetInfo.refresh).toHaveBeenCalledTimes(1);
    expect(harness.state.isOffline).toBe(false);
  });

  it('clears an offline decision on the next positive reading', async () => {
    const harness = createHarness();
    await harness.render();
    (NetInfo.refresh as jest.Mock).mockResolvedValue(
      DISCONNECTED as unknown as NetInfoState,
    );

    await act(async () => {
      emitNetworkRequestFailed();
    });
    await advanceNetworkCheck();
    expect(harness.state.isOffline).toBe(true);

    await emitSnapshot(ONLINE);
    expect(harness.state.isOffline).toBe(false);
  });

  it('discards an in-flight verification once a positive reading arrives', async () => {
    let resolveProbe!: (online: boolean) => void;
    mockVerifyOnline.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          resolveProbe = resolve;
        }),
    );
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    await act(async () => {
      jest.advanceTimersByTime(1600);
    });
    expect(mockVerifyOnline).toHaveBeenCalled();

    await emitSnapshot(ONLINE);

    await act(async () => {
      resolveProbe(false);
      await Promise.resolve();
    });

    expect(harness.state.isOffline).toBe(false);
  });

  it('does not apply a verification result after unmount', async () => {
    let resolveProbe!: (online: boolean) => void;
    mockVerifyOnline.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          resolveProbe = resolve;
        }),
    );
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    await act(async () => {
      jest.advanceTimersByTime(1600);
    });

    await harness.unmount();

    await act(async () => {
      resolveProbe(false);
      await Promise.resolve();
    });

    expect(harness.state.isOffline).toBe(false);
  });

  it('stays optimistic on a fresh offline signal right after returning to the app', async () => {
    let appStateHandler: (status: AppStateStatus) => void = () => undefined;
    (AppState.addEventListener as jest.Mock).mockImplementation(
      (type: string, handler: (status: AppStateStatus) => void) => {
        appStateHandler = handler;
        return { remove: jest.fn() };
      },
    );

    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    await advanceSettle();
    expect(harness.state.isOffline).toBe(true);

    await act(async () => {
      appStateHandler('active');
    });
    expect(harness.state.isOffline).toBe(false);

    await emitSnapshot(DISCONNECTED);
    await advanceSettle();
    expect(harness.state.isOffline).toBe(false);

    await harness.unmount();
  });

  it('regression: resuming the app does not drop an already-visible Offline screen', async () => {
    let appStateHandler: (status: AppStateStatus) => void = () => undefined;
    (AppState.addEventListener as jest.Mock).mockImplementation(
      (type: string, handler: (status: AppStateStatus) => void) => {
        appStateHandler = handler;
        return { remove: jest.fn() };
      },
    );
    // The device is genuinely offline, so resuming must not "recover" anything.
    (NetInfo.refresh as jest.Mock).mockResolvedValue(
      DISCONNECTED as unknown as NetInfoState,
    );

    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    await advanceSettle();
    expect(harness.state.isOffline).toBe(true);

    await act(async () => {
      appStateHandler('active');
    });
    expect(harness.state.isOffline).toBe(true);

    await advanceSettle();
    expect(harness.state.isOffline).toBe(true);
  });

  it('locks offline after the resume grace window when connectivity is still down', async () => {
    let appStateHandler: (status: AppStateStatus) => void = () => undefined;
    (AppState.addEventListener as jest.Mock).mockImplementation(
      (type: string, handler: (status: AppStateStatus) => void) => {
        appStateHandler = handler;
        return { remove: jest.fn() };
      },
    );
    (NetInfo.refresh as jest.Mock).mockResolvedValue(
      DISCONNECTED as unknown as NetInfoState,
    );

    const harness = createHarness();
    await harness.render();
    expect(harness.state.isOffline).toBe(false);

    await act(async () => {
      appStateHandler('active');
    });
    expect(harness.state.isOffline).toBe(false);

    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    await advanceSettle();
    expect(harness.state.isOffline).toBe(true);

    await harness.unmount();
  });

  it('unsubscribes from NetInfo and network-failure events on unmount', async () => {
    const harness = createHarness();
    await harness.render();

    const netInfoUnsubscribe = (NetInfo.addEventListener as jest.Mock).mock
      .results[0]?.value;

    await harness.unmount();

    expect(netInfoUnsubscribe).toHaveBeenCalled();

    await act(async () => {
      emitNetworkRequestFailed();
    });
    expect(harness.state.isOffline).toBe(false);
  });

  describe('useConnectivity on web (tab visibility)', () => {
    const listeners = new Map<string, () => void>();
    const fakeDocument = {
      visibilityState: 'hidden',
      addEventListener: (type: string, handler: () => void) => {
        listeners.set(type, handler);
      },
      removeEventListener: (type: string) => {
        listeners.delete(type);
      },
    };

    beforeEach(() => {
      listeners.clear();
      (Platform as { OS: string }).OS = 'web';
      Object.defineProperty(globalThis, 'document', {
        value: fakeDocument,
        configurable: true,
      });
    });

    it('regression: a tab becoming visible does not drop an already-visible Offline screen', async () => {
      // Focus moving to DevTools toggles tab visibility. The device is
      // genuinely offline, so the gate must survive it.
      (NetInfo.refresh as jest.Mock).mockResolvedValue(
        DISCONNECTED as unknown as NetInfoState,
      );
      const harness = createHarness();
      await harness.render();

      await emitSnapshot(DISCONNECTED);
      await advanceSettle();
      expect(harness.state.isOffline).toBe(true);

      await act(async () => {
        fakeDocument.visibilityState = 'visible';
        listeners.get('visibilitychange')?.();
      });
      expect(harness.state.isOffline).toBe(true);

      await advanceSettle();
      expect(harness.state.isOffline).toBe(true);
    });

    it('ignores a transient offline reading when the tab becomes visible again', async () => {
      const harness = createHarness();
      await harness.render();
      expect(listeners.has('visibilitychange')).toBe(true);

      await emitSnapshot(DISCONNECTED);
      await advanceSettle();
      expect(harness.state.isOffline).toBe(true);

      await act(async () => {
        fakeDocument.visibilityState = 'visible';
        listeners.get('visibilitychange')?.();
      });
      expect(harness.state.isOffline).toBe(false);

      await emitSnapshot(DISCONNECTED);
      await advanceSettle();
      expect(harness.state.isOffline).toBe(false);

      await harness.unmount();
      expect(listeners.has('visibilitychange')).toBe(false);
    });
  });
});
