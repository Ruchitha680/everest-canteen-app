import { act } from 'react';
import renderer from 'react-test-renderer';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { emitNetworkRequestFailed } from '../../../services/api/networkEvents';
import { useConnectivity } from './useConnectivity';

type HookState = ReturnType<typeof useConnectivity>;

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
  const unmount = async () => {
    await act(async () => {
      instance?.unmount();
    });
  };
  return {
    get state(): HookState {
      return latest;
    },
    render,
    unmount,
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
  beforeEach(() => {
    jest.useFakeTimers();
    (NetInfo.fetch as jest.Mock).mockClear();
    (NetInfo.addEventListener as jest.Mock).mockClear();
    (NetInfo.fetch as jest.Mock).mockResolvedValue(
      netInfoState(true, true) as unknown as NetInfoState,
    );
    (NetInfo.addEventListener as jest.Mock).mockImplementation(() => jest.fn());
  });

  const advanceSettle = async () => {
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
    expect(harness.state.isPending).toBe(false);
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

  it('first offline reading decides immediately without the settle window', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue(
      DISCONNECTED as unknown as NetInfoState,
    );
    const harness = createHarness();
    await harness.render();

    // No advanceSettle(): the very first reading (e.g. a fresh page load while
    // the network is down) must block right away, not after the debounce.
    expect(harness.state.isOffline).toBe(true);
    expect(harness.state.isPending).toBe(false);
  });

  it('goes offline after the settle window when the connection drops', async () => {
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    expect(harness.state.isOffline).toBe(false);

    await advanceSettle();
    expect(harness.state.isOffline).toBe(true);
  });

  it('recovers instantly on a positive reading', async () => {
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    await advanceSettle();
    expect(harness.state.isOffline).toBe(true);

    await emitSnapshot(ONLINE);
    expect(harness.state.isOffline).toBe(false);
  });

  it('does not flicker on a transient drop that recovers before the settle window', async () => {
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(DISCONNECTED);
    await emitSnapshot(ONLINE);
    await advanceSettle();

    expect(harness.state.isOffline).toBe(false);
  });

  it('treats Wi-Fi-without-internet as offline (unreachable)', async () => {
    const harness = createHarness();
    await harness.render();

    await emitSnapshot(WIFI_NO_INTERNET);
    await advanceSettle();

    expect(harness.state.isOffline).toBe(true);
  });

  it('goes offline immediately on a network request failure', async () => {
    const harness = createHarness();
    await harness.render();

    await act(async () => {
      emitNetworkRequestFailed();
    });

    expect(harness.state.isOffline).toBe(true);
  });

  it('clears the request-failure signal on the next positive reading', async () => {
    const harness = createHarness();
    await harness.render();

    await act(async () => {
      emitNetworkRequestFailed();
    });
    expect(harness.state.isOffline).toBe(true);

    await emitSnapshot(ONLINE);
    expect(harness.state.isOffline).toBe(false);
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
});
