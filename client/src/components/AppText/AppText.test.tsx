import { act } from 'react';
import { Text as RNText } from 'react-native';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../theme/ThemeProvider';
import { AppText } from './AppText';

async function renderText(variant: Parameters<typeof AppText>[0]['variant']) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <AppText variant={variant}>Hello</AppText>
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('AppText', () => {
  it('applies the requested typography variant', async () => {
    const tree = await renderText('greeting');

    const text = tree.root.findByType(RNText);
    const styles = Array.isArray(text.props.style)
      ? text.props.style
      : [text.props.style];
    const flattened = Object.assign({}, ...styles.filter(Boolean));
    expect(flattened.fontFamily).toBeTruthy();
    expect(flattened.color).toBeTruthy();
  });

  it('falls back to the default variant when none is given', async () => {
    const tree = await renderText(undefined);

    expect(tree.root.findByProps({ children: 'Hello' })).toBeTruthy();
  });
});
