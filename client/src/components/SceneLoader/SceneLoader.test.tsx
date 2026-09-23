import { act } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import renderer from 'react-test-renderer';
import { getTheme } from '../../theme/theme';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { SceneLoader } from './SceneLoader';

async function renderLoader(colorScheme?: 'light' | 'dark' | null) {
  let tree: renderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme={colorScheme}>
        <SceneLoader />
      </ThemeProvider>,
    );
  });
  return tree!;
}

describe('SceneLoader', () => {
  it('renders an activity indicator as the loader', async () => {
    const root = await renderLoader();
    expect(root.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(
      0,
    );
  });

  it('fills the scene with no background of its own', async () => {
    const root = await renderLoader();
    const container = root.root.findByProps({ testID: 'scene-loader' });
    const style = StyleSheet.flatten(container.props.style);

    expect(style.flex).toBe(1);
    expect(style.backgroundColor).toBeUndefined();
  });

  it('paints the spinner in the active-mode accent', async () => {
    const lightRoot = await renderLoader('light');
    const darkRoot = await renderLoader('dark');

    const lightSpinner = lightRoot.root.findByType(ActivityIndicator);
    const darkSpinner = darkRoot.root.findByType(ActivityIndicator);

    expect(lightSpinner.props.color).toBe(getTheme('light').colors.accent);
    expect(darkSpinner.props.color).toBe(getTheme('dark').colors.accent);
  });
});
