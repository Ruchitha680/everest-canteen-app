import { act } from 'react';
import renderer, { type ReactTestRenderer } from 'react-test-renderer';
import { Text } from 'react-native';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { ThemeProvider } from '../../../theme/ThemeProvider';
import { OfflineProvider } from './OfflineContext';

jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
import { OfflineGate } from '../components/OfflineGate/OfflineGate';

const mockCheckReachability = jest.fn();

jest.mock('../services/reachability', () => ({
  checkReachability: () => mockCheckReachability(),
}));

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
    mockSession.role = 'user';
    mockSession.isLoading = false;
    mockSession.user = { uid: 'uid-1', email: 'member@everest.engineering' };
    mockSession.retryRestore.mockClear();
    (NetInfo.fetch as jest.Mock).mockResolvedValue(
      netInfoState(true, true) as unknown as NetInfoState,
    );
    (NetInfo.addEventListener as jest.Mock).mockClear();
    (NetInfo.addEventListener as jest.Mock).mockImplementation(() => jest.fn());
  });

  async function renderApp() {
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider colorScheme="light">
          <OfflineProvider>
            <OfflineGate>
              <Text>CONTENT</Text>
            </OfflineGate>
          </OfflineProvider>
        </ThemeProvider>,
      );
    });
    return tree;
  }

  const enterOffline = async () => {
    await act(async () => {
      netInfoListener()(netInfoState(false, false));
    });
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
  };

  it('shows the overlay on a real offline reading and keeps it up when the network returns until Try Again', async () => {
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
    expect(tree.root.findByProps({ testID: 'offline-screen' })).toBeTruthy();

    mockCheckReachability.mockResolvedValue(true);
    await act(async () => {
      findButton(tree).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });
    tree.update(
      <ThemeProvider colorScheme="light">
        <OfflineProvider>
          <OfflineGate>
            <Text>CONTENT</Text>
          </OfflineGate>
        </OfflineProvider>
      </ThemeProvider>,
    );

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
    tree.update(
      <ThemeProvider colorScheme="light">
        <OfflineProvider>
          <OfflineGate>
            <Text>CONTENT</Text>
          </OfflineGate>
        </OfflineProvider>
      </ThemeProvider>,
    );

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
    tree.update(
      <ThemeProvider colorScheme="light">
        <OfflineProvider>
          <OfflineGate>
            <Text>CONTENT</Text>
          </OfflineGate>
        </OfflineProvider>
      </ThemeProvider>,
    );
    expect(tree.root.findAllByProps({ testID: 'offline-screen' })).toHaveLength(
      0,
    );
  });
});
