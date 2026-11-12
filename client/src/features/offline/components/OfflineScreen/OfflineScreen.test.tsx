import { act } from 'react';
import renderer, {
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { ActivityIndicator, Text } from 'react-native';
import strings from '../../../../constants/strings.json';
import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { useResponsive, type Responsive } from '../../../../utils/responsive';
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));

import { OfflineScreen } from './OfflineScreen';

const mockRetry = jest.fn();
const mockOffline = {
  isOffline: true,
  isChecking: false,
  retry: () => mockRetry(),
};

jest.mock('../../context/OfflineContext', () => ({
  useOffline: () => mockOffline,
}));

jest.mock('../../../../utils/responsive', () => ({
  ...jest.requireActual('../../../../utils/responsive'),
  useResponsive: jest.fn(),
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

const mockUseResponsive = jest.mocked(useResponsive);

const DEFAULT_RESPONSIVE: Responsive = {
  width: 480,
  height: 800,
  scale: (base: number) => base,
  gutter: 16,
  isCompact: true,
  isPhone: true,
  isTablet: false,
  isDesktop: false,
};

const DESKTOP_RESPONSIVE: Responsive = {
  ...DEFAULT_RESPONSIVE,
  width: 1200,
  isCompact: false,
  isPhone: false,
  isTablet: false,
  isDesktop: true,
};

function textContents(tree: ReactTestRenderer): unknown[] {
  return tree.root.findAllByType(Text).map((node) => node.props.children);
}

function containerStyle(tree: ReactTestRenderer) {
  return tree.root.findByProps({ testID: 'offline-screen' }).props.style;
}

describe('OfflineScreen (014-offline-screen)', () => {
  beforeEach(() => {
    mockOffline.isOffline = true;
    mockOffline.isChecking = false;
    mockRetry.mockReset();
    mockRetry.mockResolvedValue(true);
    mockSession.role = 'user';
    mockSession.isLoading = false;
    mockSession.user = { uid: 'uid-1', email: 'member@everest.engineering' };
    mockSession.retryRestore.mockClear();
    mockUseResponsive.mockReturnValue(DEFAULT_RESPONSIVE);
  });

  async function renderScreen(colorScheme: 'light' | 'dark' = 'light') {
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider colorScheme={colorScheme}>
          <OfflineScreen />
        </ThemeProvider>,
      );
    });
    return tree;
  }

  async function flushFeedbackLoader() {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));
    });
  }

  it('renders the offline icon in light mode', async () => {
    const tree = await renderScreen('light');

    expect(tree.root.findByProps({ name: 'wifi-off' })).toBeTruthy();
  });

  it('themes the icon tile and icon for light and dark mode', async () => {
    const light = await renderScreen('light');
    const dark = await renderScreen('dark');

    expect(
      light.root.findByProps({ testID: 'offline-icon-badge' }).props.style
        .backgroundColor,
    ).toBe(getTheme('light').colors.iconTileBg);
    expect(
      dark.root.findByProps({ testID: 'offline-icon-badge' }).props.style
        .backgroundColor,
    ).toBe(getTheme('dark').colors.iconTileBg);
    expect(light.root.findByProps({ name: 'wifi-off' }).props.color).toBe(
      getTheme('light').colors.textSecondary,
    );
    expect(dark.root.findByProps({ name: 'wifi-off' }).props.color).toBe(
      getTheme('dark').colors.textSecondary,
    );
  });

  it('renders the offline title and message', async () => {
    const tree = await renderScreen();

    expect(textContents(tree)).toContain(strings.offline.title);
    expect(textContents(tree)).toContain(strings.offline.message);
  });

  it('presents a Try Again button with a button accessibility role', async () => {
    const tree = await renderScreen();

    expect(textContents(tree)).toContain(strings.offline.tryAgain);

    const buttons = tree.root
      .findAllByProps({ accessibilityRole: 'button' })
      .filter((node) => typeof node.props.onPress === 'function');
    expect(buttons).toHaveLength(1);
  });

  it('leads the Try Again label with a refresh icon at the start of the button', async () => {
    const tree = await renderScreen();

    const button = tree.root.findByProps({ testID: 'offline-try-again' });
    type InOrder = { icon?: boolean; text?: unknown };
    const order: InOrder[] = [];
    const collect = (node: ReactTestInstance) => {
      const props = node.props as Record<string, unknown>;
      if (props.name === 'refresh-cw') order.push({ icon: true });
      if (node.type === Text) order.push({ text: props.children });
      node.children.forEach((child) => {
        if (typeof child === 'string') {
          return;
        }
        collect(child);
      });
    };
    collect(button);

    const iconIndex = order.findIndex((item) => item.icon);
    const textIndex = order.findIndex(
      (item) => item.text === strings.offline.tryAgain,
    );
    expect(iconIndex).toBeGreaterThanOrEqual(0);
    expect(textIndex).toBeGreaterThan(iconIndex);
  });

  it('US2: shows the checking label while a retry is in flight', async () => {
    mockOffline.isChecking = true;
    const tree = await renderScreen();

    expect(textContents(tree)).toContain(strings.offline.checking);
    expect(tree.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(
      0,
    );
    expect(textContents(tree)).not.toContain(strings.offline.tryAgain);
  });

  it('US2: pressing Try Again calls the connectivity retry', async () => {
    const tree = await renderScreen();

    const button = tree.root
      .findAllByProps({ accessibilityRole: 'button' })
      .filter((node) => typeof node.props.onPress === 'function')[0]!;

    await act(async () => {
      button.props.onPress();
    });

    expect(mockRetry).toHaveBeenCalledTimes(1);
    await flushFeedbackLoader();
  });

  it('US4: Try Again after recovery finishes a degraded session restore', async () => {
    mockSession.role = null;
    mockSession.isLoading = true;
    const tree = await renderScreen();

    const button = tree.root
      .findAllByProps({ accessibilityRole: 'button' })
      .filter((node) => typeof node.props.onPress === 'function')[0]!;

    await act(async () => {
      button.props.onPress();
    });

    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(mockSession.retryRestore).toHaveBeenCalledTimes(1);
    await flushFeedbackLoader();
  });

  it('US4: Try Again does not touch a session that already has a role', async () => {
    const tree = await renderScreen();

    const button = tree.root
      .findAllByProps({ accessibilityRole: 'button' })
      .filter((node) => typeof node.props.onPress === 'function')[0]!;

    await act(async () => {
      button.props.onPress();
    });

    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(mockSession.retryRestore).not.toHaveBeenCalled();
    await flushFeedbackLoader();
  });

  it('keeps the loader visible briefly even when the check resolves instantly', async () => {
    const tree = await renderScreen();

    const button = tree.root
      .findAllByProps({ accessibilityRole: 'button' })
      .filter((node) => typeof node.props.onPress === 'function')[0]!;

    await act(async () => {
      button.props.onPress();
    });

    expect(textContents(tree)).toContain(strings.offline.checking);
    expect(tree.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(
      0,
    );

    await flushFeedbackLoader();

    expect(textContents(tree)).toContain(strings.offline.tryAgain);
    expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(0);
  });

  it('US3: light mode uses the light surface token, dark mode the dark surface token', async () => {
    const light = await renderScreen('light');
    const dark = await renderScreen('dark');

    expect(containerStyle(light).backgroundColor).toBe(
      getTheme('light').colors.surface,
    );
    expect(containerStyle(dark).backgroundColor).toBe(
      getTheme('dark').colors.surface,
    );
  });

  it('US3: compact phones use tighter edge padding and a centered content column', async () => {
    mockUseResponsive.mockReturnValue(DEFAULT_RESPONSIVE);
    const tree = await renderScreen();

    expect(containerStyle(tree).paddingHorizontal).toBe(28);
    const contentStyle = tree.root.findByProps({ testID: 'offline-content' })
      .props.style;
    expect(contentStyle.maxWidth).toBe(460);
  });

  it('US3: wider desktop viewports widen the layout padding', async () => {
    mockUseResponsive.mockReturnValue(DESKTOP_RESPONSIVE);
    const tree = await renderScreen();

    expect(containerStyle(tree).paddingHorizontal).toBe(48);
  });

  it('T025: the decorative icon is hidden from screen readers', async () => {
    const tree = await renderScreen();

    const badge = tree.root.findByProps({ testID: 'offline-icon-badge' });
    expect(badge.props.accessibilityElementsHidden).toBe(true);
    expect(badge.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('T025: the title is announced as a semantic heading', async () => {
    const tree = await renderScreen();

    const title = tree.root
      .findAllByType(Text)
      .find((node) => node.props.children === strings.offline.title);
    expect(title?.props.role).toBe('heading');
  });
});
