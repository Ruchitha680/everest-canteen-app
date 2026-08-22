import { act } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../constants/strings.json';
import { getTheme } from '../../theme/theme';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { SplashScreen } from './SplashScreen';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    replace: mockReplace,
  }),
}));

async function renderSplash(colorScheme?: 'light' | 'dark' | null) {
  let tree: renderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme={colorScheme}>
        <SplashScreen />
      </ThemeProvider>,
    );
  });
  return tree!;
}

describe('SplashScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockReplace.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders the centralized app name and tagline', async () => {
    const root = await renderSplash();

    const texts = root.root.findAllByType(Text);
    const renderedTexts = texts.map((node) => node.props.children);

    expect(renderedTexts).toContain(strings.app.name);
    expect(renderedTexts).toContain(strings.app.tagline);
  });

  it('keeps the same brand yellow background in both modes', async () => {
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
    expect(darkBackground).toBe(lightBackground);
  });

  it('draws the wordmark and tagline with per-mode splash ink', async () => {
    const light = getTheme('light');
    const dark = getTheme('dark');

    const root = await renderSplash();
    const titleStyle = StyleSheet.flatten(
      root.root.findByProps({ children: strings.app.name }).props.style,
    );
    expect(titleStyle.color).toBe(light.colors.onSplash);

    const darkRoot = await renderSplash('dark');
    const darkTitleStyle = StyleSheet.flatten(
      darkRoot.root.findByProps({ children: strings.app.name }).props.style,
    );
    expect(darkTitleStyle.color).toBe(dark.colors.onSplash);
    expect(dark.colors.onSplash).not.toBe(light.colors.onSplash);
  });

  it('renders the official brand logo image above the wordmark', async () => {
    const theme = getTheme('light');
    const root = await renderSplash();

    const images = root.root.findAllByType(Image);
    expect(images).toHaveLength(1);

    const logoStyle = StyleSheet.flatten(images[0]?.props.style);
    expect(logoStyle?.width).toBe(220);
    expect(logoStyle?.height).toBe(220);
    expect(logoStyle?.marginBottom).toBe(theme.spacing.xxl);

    const [firstText] = root.root.findAllByType(Text);
    expect(firstText?.props.children).not.toBe(strings.app.tagline);
  });

  it('styles the wordmark and tagline from the display text styles', async () => {
    const theme = getTheme('light');
    const root = await renderSplash();

    const title = root.root.findByProps({ children: strings.app.name });
    const titleStyle = StyleSheet.flatten(title.props.style);
    expect(titleStyle).toEqual(theme.typography.textStyles.appTitle);
    expect(String(titleStyle?.fontFamily)).toContain('Poppins');

    const tagline = root.root.findByProps({ children: strings.app.tagline });
    expect(StyleSheet.flatten(tagline.props.style)).toEqual(
      theme.typography.textStyles.appTagline,
    );
  });

  it('replaces onto the sign-in route once after two seconds', async () => {
    expect(mockReplace).not.toHaveBeenCalled();

    await renderSplash();
    expect(mockReplace).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(2000);
    });

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
  });

  it('cancels the pending handoff when unmounted early', async () => {
    const tree = await renderSplash();

    await act(async () => {
      tree.unmount();
    });
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });

    expect(mockReplace).not.toHaveBeenCalled();
  });
});
