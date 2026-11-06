import { act } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import renderer from 'react-test-renderer';
import { getTheme } from '../../theme/theme';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { LoadingScreen } from './LoadingScreen';

async function renderLoading(colorScheme?: 'light' | 'dark' | null) {
  let tree: renderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme={colorScheme}>
        <LoadingScreen />
      </ThemeProvider>,
    );
  });
  return tree!;
}

describe('LoadingScreen', () => {
  it('renders an activity indicator as the loader', async () => {
    const root = await renderLoading();
    expect(root.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(
      0,
    );
  });

  it('keeps the brand yellow stage as the light loading background', async () => {
    const root = await renderLoading('light');
    const container = root.root.findByProps({ testID: 'loading-screen' });
    const style = StyleSheet.flatten(container.props.style);

    expect(style.backgroundColor).toBe(
      getTheme('light').colors.loadingBackground,
    );
    expect(style.backgroundColor).toBe('#ECA508');
  });

  it('keeps the brand yellow stage as the dark loading background', async () => {
    const root = await renderLoading('dark');
    const container = root.root.findByProps({ testID: 'loading-screen' });
    const style = StyleSheet.flatten(container.props.style);

    expect(style.backgroundColor).toBe(
      getTheme('dark').colors.loadingBackground,
    );
    expect(style.backgroundColor).toBe('#ECA508');
  });

  it('paints the spinner in the light splash ink in both modes', async () => {
    const lightRoot = await renderLoading('light');
    const darkRoot = await renderLoading('dark');

    const lightSpinner = lightRoot.root.findByType(ActivityIndicator);
    const darkSpinner = darkRoot.root.findByType(ActivityIndicator);

    expect(lightSpinner.props.color).toBe(
      getTheme('light').colors.textOnAccent,
    );
    expect(darkSpinner.props.color).toBe(getTheme('dark').colors.textOnAccent);
    expect(lightSpinner.props.color).toBe(darkSpinner.props.color);
  });
});
