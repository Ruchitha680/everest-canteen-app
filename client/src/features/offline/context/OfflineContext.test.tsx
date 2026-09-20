import { act } from 'react';
import renderer from 'react-test-renderer';
import { OfflineProvider, useOffline } from './OfflineContext';

const mockConnectivity = {
  isOffline: false,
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
  function Probe() {
    latest = useOffline();
    return null;
  }
  const render = async () => {
    await act(async () => {
      renderer.create(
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
  };
}

describe('OfflineContext (014-offline-screen)', () => {
  beforeEach(() => {
    mockConnectivity.isOffline = false;
    mockConnectivity.forceOnline.mockClear();
    mockCheckReachability.mockReset();
    mockCheckReachability.mockResolvedValue(true);
  });

  it('defaults to online and not checking when connectivity is online', async () => {
    const harness = createHarness();
    await harness.render();

    expect(harness.state.isOffline).toBe(false);
    expect(harness.state.isChecking).toBe(false);
  });

  it('reflects an offline connectivity signal', async () => {
    mockConnectivity.isOffline = true;
    const harness = createHarness();
    await harness.render();

    expect(harness.state.isOffline).toBe(true);
  });

  it('retry success forces the app online and resets isChecking', async () => {
    mockConnectivity.isOffline = true;
    const harness = createHarness();
    await harness.render();

    await act(async () => {
      await harness.state.retry();
    });

    expect(mockCheckReachability).toHaveBeenCalledTimes(1);
    expect(mockConnectivity.forceOnline).toHaveBeenCalledTimes(1);
    expect(harness.state.isChecking).toBe(false);
  });

  it('retry failure keeps the app offline and does not force online', async () => {
    mockConnectivity.isOffline = true;
    mockCheckReachability.mockResolvedValue(false);
    const harness = createHarness();
    await harness.render();

    await act(async () => {
      await harness.state.retry();
    });

    expect(mockConnectivity.forceOnline).not.toHaveBeenCalled();
    expect(harness.state.isChecking).toBe(false);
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

    let retryPromise!: Promise<void>;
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
