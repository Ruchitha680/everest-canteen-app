import { act } from 'react';
import renderer, { type ReactTestRenderer } from 'react-test-renderer';
import { OfflineProvider, useOffline } from './OfflineContext';

const mockConnectivity = {
  isOffline: false,
  isPending: false,
  forceOnline: jest.fn(),
  snapshot: { isConnected: true, isInternetReachable: true },
};

jest.mock('../hooks/useConnectivity', () => ({
  useConnectivity: () => mockConnectivity,
}));

const mockCheckReachability = jest.fn();

jest.mock('../services/reachability', () => ({
  checkReachability: () => mockCheckReachability(),
}));

type HookState = ReturnType<typeof useOffline>;

function createHarness() {
  let latest!: HookState;
  let tree!: ReactTestRenderer;
  function Probe() {
    latest = useOffline();
    return null;
  }
  const render = async () => {
    await act(async () => {
      tree = renderer.create(
        <OfflineProvider>
          <Probe />
        </OfflineProvider>,
      );
    });
  };
  const update = async () => {
    await act(async () => {
      tree.update(
        <OfflineProvider>
          <Probe />
        </OfflineProvider>,
      );
    });
  };
  return {
    get state(): HookState {
      return latest;
    },
    render,
    update,
  };
}

describe('OfflineContext (014-offline-screen)', () => {
  beforeEach(() => {
    mockConnectivity.isOffline = false;
    mockConnectivity.isPending = false;
    mockConnectivity.forceOnline.mockClear();
    mockCheckReachability.mockReset();
    mockCheckReachability.mockResolvedValue(true);
  });

  it('defaults to online, unblocked and not checking when connectivity is online', async () => {
    const harness = createHarness();
    await harness.render();

    expect(harness.state.isOffline).toBe(false);
    expect(harness.state.isPending).toBe(false);
    expect(harness.state.isBlocked).toBe(false);
    expect(harness.state.isChecking).toBe(false);
  });

  it('exposes the undetermined phase until the first reading decides', async () => {
    mockConnectivity.isPending = true;
    const harness = createHarness();
    await harness.render();

    expect(harness.state.isPending).toBe(true);
  });

  it('reflects an offline connectivity signal and blocks the app behind the gate', async () => {
    mockConnectivity.isOffline = true;
    const harness = createHarness();
    await harness.render();

    expect(harness.state.isOffline).toBe(true);
    expect(harness.state.isBlocked).toBe(true);
  });

  it('retry success forces the app online, unblocks and resets isChecking', async () => {
    mockConnectivity.isOffline = true;
    const harness = createHarness();
    await harness.render();

    let online = false;
    await act(async () => {
      online = await harness.state.retry();
    });

    expect(mockCheckReachability).toHaveBeenCalledTimes(1);
    expect(mockConnectivity.forceOnline).toHaveBeenCalledTimes(1);
    expect(online).toBe(true);
    expect(harness.state.isChecking).toBe(false);
    expect(harness.state.isBlocked).toBe(false);
  });

  it('retry failure keeps the app offline and blocked and does not force online', async () => {
    mockConnectivity.isOffline = true;
    mockCheckReachability.mockResolvedValue(false);
    const harness = createHarness();
    await harness.render();

    let online = true;
    await act(async () => {
      online = await harness.state.retry();
    });

    expect(mockConnectivity.forceOnline).not.toHaveBeenCalled();
    expect(online).toBe(false);
    expect(harness.state.isChecking).toBe(false);
    expect(harness.state.isBlocked).toBe(true);
  });

  it('keeps the app blocked when the network returns without an explicit retry', async () => {
    mockConnectivity.isOffline = true;
    const harness = createHarness();
    await harness.render();
    expect(harness.state.isBlocked).toBe(true);

    mockConnectivity.isOffline = false;
    await harness.update();

    expect(harness.state.isOffline).toBe(false);
    expect(harness.state.isBlocked).toBe(true);
  });

  it('toggles isChecking while the reachability check is in flight', async () => {
    let resolveReachability!: (value: boolean) => void;
    mockCheckReachability.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          resolveReachability = resolve;
        }),
    );
    const harness = createHarness();
    await harness.render();

    let retryPromise!: Promise<boolean>;
    await act(async () => {
      retryPromise = harness.state.retry();
    });
    expect(harness.state.isChecking).toBe(true);

    await act(async () => {
      resolveReachability(true);
      await retryPromise;
    });
    expect(harness.state.isChecking).toBe(false);
  });
});
