import { act } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import renderer from 'react-test-renderer';
import { useRouter } from 'expo-router';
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

  it('keeps the identical brand yellow background in both modes', async () => {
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

    expect(lightBackground).toBe(light.colors.background);
    expect(darkBackground).toBe(dark.colors.background);
    expect(darkBackground).toBe(lightBackground);
  });

  it('draws wordmark, tagline, and mark with the shared brand ink', async () => {
    const light = getTheme('light');
    const dark = getTheme('dark');

    const root = await renderSplash();
    const backgrounds = root.root
      .findAllByType(View)
      .map((node) => StyleSheet.flatten(node.props.style)?.backgroundColor);

    expect(backgrounds).toContain(light.colors.onBrand);
    expect(dark.colors.onBrand).toBe(light.colors.onBrand);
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
    const { useRouter } = jest.requireMock('expo-router') as {
      useRouter: typeof useRouter;
    };
    expect(useRouter().replace).not.toHaveBeenCalled();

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
