import { act } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import renderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import strings from '../../constants/strings.json';
import { getTheme } from '../../theme/theme';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { SplashView } from './SplashView';

async function renderSplashView(colorScheme?: 'light' | 'dark' | null) {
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
          <SplashView />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree!;
}

describe('SplashView', () => {
  it('paints the light splash background and dot tokens', async () => {
    const theme = getTheme('light');
    const tree = await renderSplashView('light');
    const container = tree.root.findByProps({ testID: 'splash-loading-dots' });

    expect(
      StyleSheet.flatten(tree.root.findAllByType(View)[0]?.props.style)
        .backgroundColor,
    ).toBe(theme.colors.splashBackground);

    const dots = container.findAll(
      (node) =>
        node.type === View && node.props.testID === 'splash-loading-dot',
    );
    expect(dots).toHaveLength(3);
    expect(
      dots.map((dot) => StyleSheet.flatten(dot.props.style).backgroundColor),
    ).toEqual([
      theme.colors.splashDotDim,
      theme.colors.splashDotMedium,
      theme.colors.splashDotBright,
    ]);
  });

  it('paints the dark splash background and dot tokens', async () => {
    const theme = getTheme('dark');
    const tree = await renderSplashView('dark');
    const dotsContainer = tree.root.findByProps({
      testID: 'splash-loading-dots',
    });

    expect(
      StyleSheet.flatten(tree.root.findAllByType(View)[0]?.props.style)
        .backgroundColor,
    ).toBe(theme.colors.splashBackground);

    const dots = dotsContainer.findAll(
      (node) =>
        node.type === View && node.props.testID === 'splash-loading-dot',
    );
    expect(
      dots.map((dot) => StyleSheet.flatten(dot.props.style).backgroundColor),
    ).toEqual([
      theme.colors.splashDotDim,
      theme.colors.splashDotMedium,
      theme.colors.splashDotBright,
    ]);
  });

  it('shows the app name, tagline, logo label, and hidden loading status', async () => {
    const tree = await renderSplashView('light');
    const text = tree.root
      .findAllByType(Text)
      .map((node) => node.props.children);

    expect(text).toContain(strings.app.name);
    expect(text).toContain(strings.app.tagline);
    expect(text).toContain(strings.splash.loading);
    expect(
      tree.root.findByProps({
        accessibilityLabel: strings.splash.logoAccessibilityLabel,
      }),
    ).toBeTruthy();
  });
});
