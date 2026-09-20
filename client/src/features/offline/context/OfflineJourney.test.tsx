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

  it('shows the overlay on a real NetInfo offline reading and hides it on auto-recovery (no retry)', async () => {
    const tree = await renderApp();

    expect(tree.root.findAllByProps({ testID: 'offline-screen' })).toHaveLength(
      0,
    );

    await enterOffline();

    expect(tree.root.findByProps({ testID: 'offline-screen' })).toBeTruthy();

    await act(async () => {
      netInfoListener()(netInfoState(true, true));
    });

    expect(tree.root.findAllByProps({ testID: 'offline-screen' })).toHaveLength(
      0,
    );
    expect(mockCheckReachability).not.toHaveBeenCalled();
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
});
