import { act } from 'react';
import { Text as RNText } from 'react-native';
import renderer from 'react-test-renderer';

import { getTheme } from '../../theme/theme';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { AppText, resolveAppTextStyle } from './AppText';

function flattenStyle(style: unknown) {
  const styles = Array.isArray(style) ? style : [style];
  return Object.assign({}, ...styles.filter(Boolean));
}

async function renderText(
  variant: Parameters<typeof AppText>[0]['variant'],
  style?: Parameters<typeof AppText>[0]['style'],
) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <AppText variant={variant} style={style}>
          Hello
        </AppText>
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('AppText', () => {
  it('applies the requested typography variant', async () => {
    const tree = await renderText('greeting');

    const text = tree.root.findByType(RNText);
    const flattened = flattenStyle(text.props.style);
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
    const flattened = flattenStyle(text.props.style);

    expect(flattened.fontSize).toBe(14);
    expect(flattened.lineHeight).toBe(19.6);
    expect(text.props.allowFontScaling).toBe(true);
  });

  it('matches a style override font size to its shared line height', async () => {
    const tree = await renderText(undefined, { fontSize: 18 });
    const text = tree.root.findByType(RNText);
    const flattened = flattenStyle(text.props.style);

    expect(flattened.fontSize).toBe(18);
    expect(flattened.lineHeight).toBe(23.4);
  });

  it('keeps the variant font size and line height for unrelated overrides', async () => {
    const tree = await renderText(undefined, { color: '#111111' });
    const text = tree.root.findByType(RNText);
    const flattened = flattenStyle(text.props.style);

    expect(flattened.fontSize).toBe(14);
    expect(flattened.lineHeight).toBe(19.6);
    expect(flattened.color).toBe('#111111');
  });

  it('keeps an explicit line height override', async () => {
    const tree = await renderText(undefined, {
      fontSize: 18,
      lineHeight: 30,
    });
    const text = tree.root.findByType(RNText);
    const flattened = flattenStyle(text.props.style);

    expect(flattened.fontSize).toBe(18);
    expect(flattened.lineHeight).toBe(30);
  });

  it('resolves array and nested style overrides consistently', async () => {
    const tree = await renderText(undefined, [
      { fontSize: 16 },
      [{ color: '#000000' }],
    ]);
    const text = tree.root.findByType(RNText);
    const flattened = flattenStyle(text.props.style);

    expect(flattened.fontSize).toBe(16);
    expect(flattened.lineHeight).toBe(24);
    expect(flattened.color).toBe('#000000');
  });

  it('derives a line height for font sizes outside the shared scale', () => {
    const theme = getTheme('light');
    const resolved = resolveAppTextStyle({
      variantStyle: theme.typography.textStyles.body,
      override: { fontSize: 17 },
      lineHeightFor: theme.typography.lineHeightFor,
    });

    expect(resolved.fontSize).toBe(17);
    expect(resolved.lineHeight).toBe(24);
  });

  it('keeps the variant line height when no override is provided', () => {
    const theme = getTheme('light');
    const resolved = resolveAppTextStyle({
      variantStyle: theme.typography.textStyles.body,
      lineHeightFor: theme.typography.lineHeightFor,
    });

    expect(resolved.fontSize).toBe(16);
    expect(resolved.lineHeight).toBe(24);
  });
});
