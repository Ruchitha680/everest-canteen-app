import { act } from 'react';
import renderer, { type ReactTestRenderer } from 'react-test-renderer';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { ThemeProvider } from '../../../theme/ThemeProvider';
import { OfflineProvider } from './OfflineContext';

jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
import { OfflineGate } from '../components/OfflineGate/OfflineGate';

const mockCheckReachability = jest.fn();
const mockVerifyOnline = jest.fn();

jest.mock('../services/reachability', () => {
  const actual = jest.requireActual('../services/reachability');
  return {
    ...actual,
    checkReachability: () => mockCheckReachability(),
    verifyOnline: () => mockVerifyOnline(),
  };
});

const mockSession = {
  isLoading: false,
  user: { uid: 'uid-1', email: 'member@everest.engineering' },
  role: 'user' as string | null,
  retryRestore: jest.fn(),
};

jest.mock('../../../features/auth/context/SessionContext', () => ({
  useSession: () => mockSession,
}));

function netInfoState(
  isConnected: boolean,
  isInternetReachable: boolean,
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

function findButton(tree: ReactTestRenderer) {
  return tree.root
    .findAllByProps({ accessibilityRole: 'button' })
    .filter((node) => typeof node.props.onPress === 'function')[0]!;
}

describe('Offline user journey (014-offline-screen) — real connectivity', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockCheckReachability.mockReset();
    mockVerifyOnline.mockReset();
    mockVerifyOnline.mockResolvedValue(true);
    mockSession.role = 'user';
    mockSession.isLoading = false;
    mockSession.user = { uid: 'uid-1', email: 'member@everest.engineering' };
    mockSession.retryRestore.mockClear();
    (NetInfo.fetch as jest.Mock).mockResolvedValue(
      netInfoState(true, true) as unknown as NetInfoState,
    );
    (NetInfo.refresh as jest.Mock).mockClear();
    (NetInfo.addEventListener as jest.Mock).mockClear();
    (NetInfo.addEventListener as jest.Mock).mockImplementation(() => jest.fn());
  });

  function appElement() {
    return (
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 0, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider colorScheme="light">
          <OfflineProvider>
            <OfflineGate>
              <Text>CONTENT</Text>
            </OfflineGate>
          </OfflineProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    );
  }

  async function renderApp() {
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(appElement());
    });
    return tree;
  }

  const enterOffline = async (verificationSaysOnline = false) => {
    mockVerifyOnline.mockResolvedValue(verificationSaysOnline);
    await act(async () => {
      netInfoListener()(netInfoState(false, false));
    });
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
  };

  it('does not block a reload whose first offline reading is stale — verification says online', async () => {
    const tree = await renderApp();

    await enterOffline(true);

    expect(mockVerifyOnline).toHaveBeenCalled();
    expect(tree.root.findAllByProps({ testID: 'offline-screen' })).toHaveLength(
      0,
    );
    expect(
      tree.root
        .findAllByType(Text)
        .some((node) => String(node.props.children).includes('CONTENT')),
    ).toBe(true);
  });

  it('keeps the requested screen mounted until the offline verdict replaces it after reload', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue(
      netInfoState(false, false) as unknown as NetInfoState,
    );
    mockVerifyOnline.mockResolvedValue(false);
    const tree = await renderApp();

    const appIsRendered = () =>
      tree.root
        .findAllByType(Text)
        .some((node) => String(node.props.children).includes('CONTENT'));

    expect(appIsRendered()).toBe(true);
    expect(tree.root.findAllByProps({ testID: 'offline-screen' })).toHaveLength(
      0,
    );

    await act(async () => {
      jest.advanceTimersByTime(2000);
    });

    expect(appIsRendered()).toBe(false);
    expect(
      tree.root.findAllByProps({ testID: 'offline-screen' }).length,
    ).toBeGreaterThan(0);
  });

  it('shows the overlay on a real offline reading and hides it on auto-recovery (no retry)', async () => {
    const tree = await renderApp();

    expect(tree.root.findAllByProps({ testID: 'offline-screen' })).toHaveLength(
      0,
    );

    await enterOffline();

    expect(tree.root.findByProps({ testID: 'offline-screen' })).toBeTruthy();

    await act(async () => {
      netInfoListener()(netInfoState(true, true));
    });

    expect(mockCheckReachability).not.toHaveBeenCalled();
    expect(tree.root.findAllByProps({ testID: 'offline-screen' })).toHaveLength(
      0,
    );
  });

  it('restores access on Try Again when the reachability check succeeds', async () => {
    mockCheckReachability.mockResolvedValue(true);
    const tree = await renderApp();
    await enterOffline();

    expect(tree.root.findByProps({ testID: 'offline-screen' })).toBeTruthy();

    await act(async () => {
      findButton(tree).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockCheckReachability).toHaveBeenCalledTimes(1);
    await act(async () => {
      tree.update(appElement());
    });

    expect(tree.root.findAllByProps({ testID: 'offline-screen' })).toHaveLength(
      0,
    );
  });

  it('keeps the user on the Offline screen when Try Again finds no connection', async () => {
    mockCheckReachability.mockResolvedValue(false);
    const tree = await renderApp();
    await enterOffline();

    await act(async () => {
      findButton(tree).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockCheckReachability).toHaveBeenCalledTimes(1);
    expect(tree.root.findByProps({ testID: 'offline-screen' })).toBeTruthy();
  });

  it('US4: finishing a restore interrupted by the outage returns the member (no sign-out)', async () => {
    mockCheckReachability.mockResolvedValue(true);
    mockSession.role = null;
    mockSession.isLoading = false;
    const tree = await renderApp();
    await enterOffline();
    mockSession.role = null;

    await act(async () => {
      findButton(tree).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockCheckReachability).toHaveBeenCalledTimes(1);
    expect(mockSession.retryRestore).toHaveBeenCalledTimes(1);
    await act(async () => {
      tree.update(appElement());
    });
    expect(tree.root.findAllByProps({ testID: 'offline-screen' })).toHaveLength(
      0,
    );
  });
});
