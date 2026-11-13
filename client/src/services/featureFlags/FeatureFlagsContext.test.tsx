import { act } from 'react';
import renderer, { type ReactTestRenderer } from 'react-test-renderer';
import { useSession } from '../../features/auth/context/SessionContext';
import { FeatureFlagsProvider, useFeatureFlags } from './FeatureFlagsContext';
import { fetchFeatureFlags } from './featureFlagsApi';
import { loadFeatureFlags, saveFeatureFlags } from './featureFlagsStorage';

jest.mock('./featureFlagsApi', () => ({
  fetchFeatureFlags: jest.fn(),
}));

jest.mock('./featureFlagsStorage', () => ({
  DEFAULT_FEATURE_FLAGS: { refundFeature: false },
  loadFeatureFlags: jest.fn(),
  saveFeatureFlags: jest.fn(),
}));

jest.mock('../../features/auth/context/SessionContext', () => ({
  useSession: jest.fn(),
}));

const mockFetch = jest.mocked(fetchFeatureFlags);
const mockLoad = jest.mocked(loadFeatureFlags);
const mockSave = jest.mocked(saveFeatureFlags);
const mockUseSession = jest.mocked(useSession);

type HookState = ReturnType<typeof useFeatureFlags>;

function setSession(uid: string | null): void {
  mockUseSession.mockReturnValue({
    user: null,
    role: uid ? 'user' : null,
    isLoading: false,
    isAuthenticated: uid !== null,
    sessionEndedReason: null,
    uid,
    setRole: jest.fn(),
    getIdToken: jest.fn().mockResolvedValue(uid ? 'token-1' : null),
    idToken: uid ? 'token-1' : null,
    clearSession: jest.fn(),
    dismissSessionEndedNotice: jest.fn(),
    retryRestore: jest.fn(),
  });
}

function createHarness() {
  let latest!: HookState;
  let tree!: ReactTestRenderer;

  function Probe() {
    latest = useFeatureFlags();
    return null;
  }

  const render = async () => {
    await act(async () => {
      tree = renderer.create(
        <FeatureFlagsProvider>
          <Probe />
        </FeatureFlagsProvider>,
      );
    });
  };

  return {
    render,
    get state() {
      return latest;
    },
    unmount: async () => {
      await act(async () => {
        tree.unmount();
      });
    },
  };
}

describe('FeatureFlagsProvider', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    mockLoad.mockReset();
    mockSave.mockReset();
    mockLoad.mockResolvedValue(null);
    setSession('user-1');
  });

  it('applies the cached flags before the network resolves', async () => {
    mockLoad.mockResolvedValue({ refundFeature: true });
    mockFetch.mockReturnValue(new Promise(() => {}));

    const harness = createHarness();
    await harness.render();

    expect(harness.state.flags.refundFeature).toBe(true);
    await harness.unmount();
  });

  it('revalidates from the server and persists the result', async () => {
    mockFetch.mockResolvedValue({ flags: { refundFeature: true } });

    const harness = createHarness();
    await harness.render();

    expect(mockFetch).toHaveBeenCalledWith('token-1');
    expect(harness.state.flags.refundFeature).toBe(true);
    expect(harness.state.isLoading).toBe(false);
    expect(mockSave).toHaveBeenCalledWith({ refundFeature: true });
    await harness.unmount();
  });

  it('overrides a stale cache when the server reports the flag off', async () => {
    mockLoad.mockResolvedValue({ refundFeature: true });
    mockFetch.mockResolvedValue({ flags: { refundFeature: false } });

    const harness = createHarness();
    await harness.render();

    expect(harness.state.flags.refundFeature).toBe(false);
    expect(mockSave).toHaveBeenCalledWith({ refundFeature: false });
    await harness.unmount();
  });

  it('fails closed when the request fails', async () => {
    mockFetch.mockRejectedValue(new Error('offline'));

    const harness = createHarness();
    await harness.render();

    expect(harness.state.flags.refundFeature).toBe(false);
    expect(harness.state.isLoading).toBe(false);
    await harness.unmount();
  });

  it('fails closed when the response omits the flag', async () => {
    mockFetch.mockResolvedValue({ flags: {} });

    const harness = createHarness();
    await harness.render();

    expect(harness.state.flags.refundFeature).toBe(false);
    await harness.unmount();
  });

  it('never calls the API without a signed-in user', async () => {
    setSession(null);

    const harness = createHarness();
    await harness.render();

    expect(mockFetch).not.toHaveBeenCalled();
    expect(harness.state.flags.refundFeature).toBe(false);
    await harness.unmount();
  });
});
