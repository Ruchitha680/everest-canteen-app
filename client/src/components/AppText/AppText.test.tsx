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

  it('uses the compact body role and keeps font scaling enabled', async () => {
    const tree = await renderText(undefined);
    const text = tree.root.findByType(RNText);
    const styles = Array.isArray(text.props.style)
      ? text.props.style
      : [text.props.style];
    const flattened = Object.assign({}, ...styles.filter(Boolean));

    expect(flattened.fontSize).toBe(14);
    expect(flattened.lineHeight).toBe(20);
    expect(text.props.allowFontScaling).toBe(true);
  });

  it('matches a style override font size to its shared line height', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <AppText style={{ fontSize: 18 }}>Heading</AppText>
        </ThemeProvider>,
      );
    });
    const text = tree.root.findByType(RNText);
    const styles = Array.isArray(text.props.style)
      ? text.props.style
      : [text.props.style];
    const flattened = Object.assign({}, ...styles.filter(Boolean));

    expect(flattened.fontSize).toBe(18);
    expect(flattened.lineHeight).toBe(24);
  });
});
