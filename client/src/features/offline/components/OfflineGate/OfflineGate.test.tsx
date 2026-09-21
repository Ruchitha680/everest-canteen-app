import { act } from 'react';
import renderer, { type ReactTestRenderer } from 'react-test-renderer';
import { BackHandler, Platform, Text } from 'react-native';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { OfflineProvider } from '../../context/OfflineContext';
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));

import { OfflineGate } from './OfflineGate';

const mockConnectivity = {
  isOffline: false,
  isPending: false,
  forceOnline: jest.fn(),
  snapshot: { isConnected: true, isInternetReachable: true },
};

jest.mock('../../hooks/useConnectivity', () => ({
  useConnectivity: () => mockConnectivity,
}));

const mockCheckReachability = jest.fn();

jest.mock('../../services/reachability', () => ({
  checkReachability: () => mockCheckReachability(),
}));

const mockSession = {
  isLoading: false,
  user: { uid: 'uid-1', email: 'member@everest.engineering' },
  role: 'user' as string | null,
  retryRestore: jest.fn(),
};

jest.mock('../../../../features/auth/context/SessionContext', () => ({
  useSession: () => mockSession,
}));

function findButton(tree: ReactTestRenderer) {
  const candidates = tree.root
    .findAllByProps({ accessibilityRole: 'button' })
    .filter((node) => typeof node.props.onPress === 'function');
  return candidates[0]!;
}

function gateElement() {
  return (
    <ThemeProvider colorScheme="light">
      <OfflineProvider>
        <OfflineGate>
          <Text>CONTENT</Text>
        </OfflineGate>
      </OfflineProvider>
    </ThemeProvider>
  );
}

async function renderGate() {
  let tree!: ReactTestRenderer;
  const element = gateElement();
  await act(async () => {
    tree = renderer.create(element);
  });
  return {
    tree,
    update: async () => {
      await act(async () => {
        tree.update(gateElement());
      });
    },
  };
}

describe('OfflineGate (014-offline-screen)', () => {
  const ORIGINAL_OS = Platform.OS;

  beforeEach(() => {
    mockConnectivity.isOffline = false;
    mockConnectivity.isPending = false;
    mockConnectivity.forceOnline.mockClear();
    mockCheckReachability.mockReset();
    mockCheckReachability.mockResolvedValue(true);
    mockSession.role = 'user';
    mockSession.isLoading = false;
    mockSession.user = { uid: 'uid-1', email: 'member@everest.engineering' };
    mockSession.retryRestore.mockClear();
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', {
      value: ORIGINAL_OS,
      configurable: true,
    });
  });

  it('renders children and no OfflineScreen while online', async () => {
    const { tree } = await renderGate();

    expect(
      tree.root
        .findAllByType(Text)
        .some((node) => String(node.props.children).includes('CONTENT')),
    ).toBe(true);
    expect(tree.root.findAllByProps({ testID: 'offline-screen' })).toHaveLength(
      0,
    );
  });

  it('mounts nothing until the first connectivity reading decides', async () => {
    mockConnectivity.isPending = true;
    mockConnectivity.isOffline = false;
    const harness = await renderGate();

    expect(
      harness.tree.root
        .findAllByType(Text)
        .some((node) => String(node.props.children).includes('CONTENT')),
    ).toBe(false);
    expect(
      harness.tree.root.findAllByProps({ testID: 'offline-screen' }),
    ).toHaveLength(0);

    mockConnectivity.isPending = false;
    await harness.update();

    expect(
      harness.tree.root
        .findAllByType(Text)
        .some((node) => String(node.props.children).includes('CONTENT')),
    ).toBe(true);
  });

  it('overlays the OfflineScreen while offline, keeping children rendered', async () => {
    mockConnectivity.isOffline = true;
    const { tree } = await renderGate();

    expect(tree.root.findByProps({ testID: 'offline-screen' })).toBeTruthy();
    expect(
      tree.root
        .findAllByType(Text)
        .some((node) => String(node.props.children).includes('CONTENT')),
    ).toBe(true);
  });

  it('registers an Android BackHandler that swallows back while offline', async () => {
    mockConnectivity.isOffline = true;
    const addSpy = jest.spyOn(BackHandler, 'addEventListener').mockClear();
    await renderGate();

    expect(addSpy).toHaveBeenCalledWith(
      'hardwareBackPress',
      expect.any(Function),
    );
    const handler = addSpy.mock.calls[0]?.[1] as () => boolean;
    expect(handler()).toBe(true);
  });

  it('does not register a BackHandler while online', async () => {
    const addSpy = jest.spyOn(BackHandler, 'addEventListener').mockClear();
    await renderGate();

    expect(addSpy).not.toHaveBeenCalled();
  });

  it('US2: retry resolving online hides the overlay and restores access', async () => {
    mockConnectivity.isOffline = true;
    mockConnectivity.forceOnline.mockImplementation(() => {
      mockConnectivity.isOffline = false;
    });
    const harness = await renderGate();

    expect(
      harness.tree.root.findByProps({ testID: 'offline-screen' }),
    ).toBeTruthy();

    await act(async () => {
      findButton(harness.tree).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });
    await harness.update();

    expect(mockCheckReachability).toHaveBeenCalledTimes(1);
    expect(mockConnectivity.forceOnline).toHaveBeenCalledTimes(1);
    expect(
      harness.tree.root.findAllByProps({ testID: 'offline-screen' }),
    ).toHaveLength(0);
  });

  it('does NOT auto-recover when the online signal returns without a retry; the overlay stays', async () => {
    mockConnectivity.isOffline = true;
    const harness = await renderGate();

    expect(
      harness.tree.root.findByProps({ testID: 'offline-screen' }),
    ).toBeTruthy();

    mockConnectivity.isOffline = false;
    await harness.update();

    expect(mockCheckReachability).not.toHaveBeenCalled();
    expect(
      harness.tree.root.findByProps({ testID: 'offline-screen' }),
    ).toBeTruthy();
  });

  it('US2: a successful Try Again after recovery dismisses the overlay', async () => {
    mockConnectivity.isOffline = true;
    mockConnectivity.forceOnline.mockImplementation(() => {
      mockConnectivity.isOffline = false;
    });
    const harness = await renderGate();

    mockConnectivity.isOffline = false;
    await harness.update();
    expect(
      harness.tree.root.findByProps({ testID: 'offline-screen' }),
    ).toBeTruthy();

    await act(async () => {
      findButton(harness.tree).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });
    await harness.update();

    expect(mockCheckReachability).toHaveBeenCalledTimes(1);
    expect(
      harness.tree.root.findAllByProps({ testID: 'offline-screen' }),
    ).toHaveLength(0);
  });

  it('US4: Try Again after recovery finishes a degraded session restore so the member returns to their screen', async () => {
    mockConnectivity.isOffline = true;
    mockConnectivity.forceOnline.mockImplementation(() => {
      mockConnectivity.isOffline = false;
    });
    mockSession.role = null;
    mockSession.isLoading = false;
    const harness = await renderGate();

    mockConnectivity.isOffline = false;
    await harness.update();

    await act(async () => {
      findButton(harness.tree).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });
    await harness.update();

    expect(mockCheckReachability).toHaveBeenCalledTimes(1);
    expect(mockSession.retryRestore).toHaveBeenCalledTimes(1);
    expect(
      harness.tree.root.findAllByProps({ testID: 'offline-screen' }),
    ).toHaveLength(0);
  });
});
