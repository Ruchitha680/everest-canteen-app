import { act } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import renderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import strings from '../../constants/strings.json';
import { getTheme } from '../../theme/theme';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { SplashScreen, SPLASH_MIN_VISIBLE_MS } from './SplashScreen';

const mockReplace = jest.fn();
const mockRetryRestore = jest.fn();

const mockSessionState = {
  isLoading: true,
  isAuthenticated: false,
  role: null as string | null,
  user: null as { uid: string; email: string } | null,
};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    replace: mockReplace,
  }),
}));

jest.mock('../../features/auth/context/SessionContext', () => ({
  useSession: () => ({
    ...mockSessionState,
    retryRestore: mockRetryRestore,
  }),
}));

let mockPendingSettingsTrip = false;
const mockConsumeSettingsTrip = jest.fn(async () => mockPendingSettingsTrip);

jest.mock('../../features/profile/services/notificationPreference', () => ({
  consumeNotificationSettingsTrip: () => mockConsumeSettingsTrip(),
}));

async function renderSplash(colorScheme?: 'light' | 'dark' | null) {
  let tree: renderer.ReactTestRenderer | undefined;

  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 0, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider colorScheme={colorScheme}>
          <SplashScreen />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });

  treeRoots = [tree!];

  return tree!;
}

describe('SplashScreen', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockRetryRestore.mockClear();
    mockSessionState.isLoading = true;
    mockSessionState.isAuthenticated = false;
    mockSessionState.role = null;
    mockSessionState.user = null;
    mockPendingSettingsTrip = false;
    mockConsumeSettingsTrip.mockClear();
    jest.useFakeTimers();
  });

  afterEach(() => {
    act(() => {
      treeRoots.forEach((tree) => tree.unmount());
      treeRoots = [];
    });
    jest.useRealTimers();
  });

  it('renders the centralized app name and tagline', async () => {
    const root = await renderSplash();

    const texts = root.root.findAllByType(Text);
    const renderedTexts = texts.map((node) => node.props.children);

    expect(renderedTexts).toContain(strings.app.name);
    expect(renderedTexts).toContain(strings.app.tagline);
  });

  it('paints each splash background from the active theme', async () => {
    const light = getTheme('light');
    const dark = getTheme('dark');

    const lightRoot = await renderSplash('light');
    const darkRoot = await renderSplash('dark');

    const lightBackground = StyleSheet.flatten(
      lightRoot.root.findByType(View).props.style,
    ).backgroundColor;

    const darkBackground = StyleSheet.flatten(
      darkRoot.root.findByType(View).props.style,
    ).backgroundColor;

    expect(lightBackground).toBe(light.colors.splashBackground);
    expect(darkBackground).toBe(dark.colors.splashBackground);
    expect(lightBackground).not.toBe(darkBackground);
  });

  it('draws the wordmark and tagline with their splash ink tokens', async () => {
    const light = getTheme('light');
    const dark = getTheme('dark');

    const root = await renderSplash();

    const titleStyle = StyleSheet.flatten(
      root.root.findByProps({ children: strings.app.name }).props.style,
    );

    expect(titleStyle.color).toBe(light.colors.splashTitle);

    const taglineStyle = StyleSheet.flatten(
      root.root.findByProps({ children: strings.app.tagline }).props.style,
    );

    expect(taglineStyle.color).toBe(light.colors.splashTagline);

    const darkRoot = await renderSplash('dark');

    const darkTitleStyle = StyleSheet.flatten(
      darkRoot.root.findByProps({ children: strings.app.name }).props.style,
    );

    expect(darkTitleStyle.color).toBe(dark.colors.splashTitle);
    expect(darkTitleStyle.color).not.toBe(titleStyle.color);
  });

  it('renders the official brand logo above the wordmark', async () => {
    const root = await renderSplash();

    const images = root.root.findAllByType(Image);

    expect(images).toHaveLength(1);

    const logoStyle = StyleSheet.flatten(images[0]?.props.style);

    expect(typeof logoStyle?.width).toBe('number');
    expect(logoStyle?.width).toBe(logoStyle?.height);
    expect(logoStyle?.width).toBeGreaterThan(0);
    expect(images[0]?.props.accessibilityLabel).toBe(
      strings.splash.logoAccessibilityLabel,
    );

    const [firstText] = root.root.findAllByType(Text);

    expect(firstText?.props.children).not.toBe(strings.app.tagline);
  });

  it('styles the wordmark and tagline from the splash text styles', async () => {
    const theme = getTheme('light');
    const root = await renderSplash();

    const title = root.root.findByProps({
      children: strings.app.name,
    });

    const titleStyle = StyleSheet.flatten(title.props.style);

    expect(titleStyle.fontFamily).toBe(
      theme.typography.textStyles.splashTitle.fontFamily,
    );
    expect(titleStyle.color).toBe(
      theme.typography.textStyles.splashTitle.color,
    );
    expect(titleStyle.textAlign).toBe('center');

    const tagline = root.root.findByProps({
      children: strings.app.tagline,
    });

    const taglineStyle = StyleSheet.flatten(tagline.props.style);

    expect(taglineStyle.fontFamily).toBe(
      theme.typography.textStyles.splashTagline.fontFamily,
    );
    expect(taglineStyle.color).toBe(
      theme.typography.textStyles.splashTagline.color,
    );
    expect(taglineStyle.textAlign).toBe('center');
  });

  it('shows a hidden loading status and three static decorative dots', async () => {
    const theme = getTheme('light');
    const root = await renderSplash();

    expect(rootHasText(strings.splash.loading)).toBe(true);

    const dots = root.root.findByProps({ testID: 'splash-loading-dots' });

    expect(dots.props['aria-hidden']).toBe(true);

    const dotNodes = dots.findAll(
      (node) =>
        node.type === View && node.props.testID === 'splash-loading-dot',
    );

    expect(dotNodes).toHaveLength(3);
    expect(
      dotNodes.map(
        (dot) => StyleSheet.flatten(dot.props.style).backgroundColor,
      ),
    ).toEqual([
      theme.colors.splashDotDim,
      theme.colors.splashDotMedium,
      theme.colors.splashDotBright,
    ]);
  });

  it('keeps the brand visuals and navigates nowhere while loading', async () => {
    await renderSplash();

    await act(async () => {
      jest.advanceTimersByTime(SPLASH_MIN_VISIBLE_MS);
    });

    expect(mockReplace).not.toHaveBeenCalled();

    expect(
      rootHasText(strings.app.name) && rootHasText(strings.app.tagline),
    ).toBe(true);
  });

  it('holds the splash for the minimum duration even when the session resolves instantly', async () => {
    mockSessionState.isLoading = false;
    mockSessionState.isAuthenticated = true;
    mockSessionState.role = 'chef';
    mockSessionState.user = {
      uid: 'uid-9',
      email: 'm@everest.engineering',
    };

    await renderSplash();

    await act(async () => {
      jest.advanceTimersByTime(SPLASH_MIN_VISIBLE_MS - 1);
    });

    expect(mockReplace).not.toHaveBeenCalled();
    expect(rootHasText(strings.app.name)).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(1);
    });

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/menu?role=chef');
  });

  it('exits to the role home exactly once when authenticated', async () => {
    mockSessionState.isLoading = false;
    mockSessionState.isAuthenticated = true;
    mockSessionState.role = 'user';
    mockSessionState.user = {
      uid: 'uid-9',
      email: 'm@everest.engineering',
    };

    await renderSplash();

    await act(async () => {
      jest.advanceTimersByTime(SPLASH_MIN_VISIBLE_MS);
    });

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/menu?role=user');
  });

  it('returns straight to the profile screen after a notification settings trip', async () => {
    mockSessionState.isLoading = false;
    mockSessionState.isAuthenticated = true;
    mockSessionState.role = 'user';
    mockSessionState.user = { uid: 'uid-9', email: 'm@everest.engineering' };
    mockPendingSettingsTrip = true;

    await renderSplash();

    await act(async () => {
      jest.advanceTimersByTime(SPLASH_MIN_VISIBLE_MS);
    });

    expect(mockConsumeSettingsTrip).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/profile?role=user');
  });

  it('consumes the settings trip so the next launch starts at the role home', async () => {
    mockSessionState.isLoading = false;
    mockSessionState.isAuthenticated = true;
    mockSessionState.role = 'user';
    mockSessionState.user = { uid: 'uid-9', email: 'm@everest.engineering' };

    await renderSplash();
    await act(async () => {
      jest.advanceTimersByTime(SPLASH_MIN_VISIBLE_MS);
    });

    expect(mockConsumeSettingsTrip).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/menu?role=user');
  });

  it('never sends a signed-out member to the profile screen', async () => {
    mockSessionState.isLoading = false;
    mockPendingSettingsTrip = true;

    await renderSplash();
    await act(async () => {
      jest.advanceTimersByTime(SPLASH_MIN_VISIBLE_MS);
    });

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
  });

  it('exits to sign-in when there is no valid session', async () => {
    mockSessionState.isLoading = false;

    await renderSplash();

    await act(async () => {
      jest.advanceTimersByTime(SPLASH_MIN_VISIBLE_MS);
    });

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
  });

  it('transitions from loading to sign-in exactly once with no premature flash', async () => {
    const first = await renderSplash();

    expect(mockReplace).not.toHaveBeenCalled();

    mockSessionState.isLoading = false;

    await act(async () => {
      first.update(
        <ThemeProvider>
          <SplashScreen />
        </ThemeProvider>,
      );
    });

    expect(mockReplace).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(SPLASH_MIN_VISIBLE_MS);
    });

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
  });

  it('repeated rapid remounts stay stable without duplicate navigation', async () => {
    const mounted: renderer.ReactTestRenderer[] = [];

    for (let i = 0; i < 3; i += 1) {
      mounted.push(await renderSplash());
    }

    expect(mockReplace).not.toHaveBeenCalled();

    await act(async () => {
      for (const tree of mounted) {
        tree.unmount();
      }
    });

    mockSessionState.isLoading = false;
    mockSessionState.isAuthenticated = true;
    mockSessionState.role = 'chef';

    const last = await renderSplash();

    await act(async () => {
      jest.advanceTimersByTime(SPLASH_MIN_VISIBLE_MS);
    });

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/menu?role=chef');

    void last;
  });

  it('shows the restore error with retry when a user is stuck without a role', async () => {
    mockSessionState.isLoading = false;
    mockSessionState.user = {
      uid: 'uid-9',
      email: 'm@everest.engineering',
    };

    await renderSplash();

    expect(mockReplace).not.toHaveBeenCalled();
    expect(rootHasText(strings.auth.restoreErrorTitle)).toBe(true);
    expect(rootHasText(strings.auth.restoreErrorMessage)).toBe(true);

    const retry = findPressableByText(strings.auth.retryAction);

    expect(retry).toBeDefined();

    await act(async () => {
      retry?.props.onPress?.();
    });

    expect(mockRetryRestore).toHaveBeenCalledTimes(1);
  });
});

function rootHasText(text: string): boolean {
  return treeRoots.some((root) =>
    root.root.findAllByType(Text).some((node) => node.props.children === text),
  );
}

let treeRoots: renderer.ReactTestRenderer[] = [];

function findPressableByText(
  text: string,
): { props: { onPress?: () => void } } | undefined {
  for (const root of treeRoots) {
    const candidates = root.root.findAll(
      (node) => typeof node.props.onPress === 'function',
    );

    for (const node of candidates) {
      const children = node.findAllByType(Text);

      if (children.some((child) => child.props.children === text)) {
        return node;
      }
    }
  }

  return undefined;
}
