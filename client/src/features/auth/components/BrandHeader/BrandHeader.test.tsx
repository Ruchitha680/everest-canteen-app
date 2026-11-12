import { act } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../../../constants/strings.json';
import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { BrandHeaderProps } from './BrandHeader';
import { BrandHeader } from './BrandHeader';

const theme = getTheme('light');

async function renderBrandHeader(
  overrides: BrandHeaderProps = {},
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <BrandHeader {...overrides} />
      </ThemeProvider>,
    );
  });
  return tree;
}

function headerView(tree: renderer.ReactTestRenderer) {
  return tree.root
    .findAllByType(View)
    .find(
      (view) =>
        StyleSheet.flatten(view.props.style).backgroundColor ===
        theme.colors.brandHeader,
    )!;
}

describe('BrandHeader', () => {
  it('renders the app name and logo badge for the login variant', async () => {
    const tree = await renderBrandHeader({ testID: 'login-header' });

    const image = tree.root.findByType(Image);
    const header = headerView(tree);
    const headerStyle = StyleSheet.flatten(header.props.style);
    expect(headerStyle.backgroundColor).toBe(theme.colors.brandHeader);

    const appName = tree.root.findByProps({
      children: strings.auth.appName,
    });
    const appNameStyle = StyleSheet.flatten(appName.props.style);
    expect(appNameStyle.color).toBe(theme.colors.onPrimary);
    expect(appNameStyle.fontFamily).toBe(theme.typography.family.display);
    expect(appNameStyle.fontSize).toBe(theme.typography.size[28]);

    const iconStyle = StyleSheet.flatten(image.props.style);
    expect(iconStyle.width).toBe(strings.styles.authHeader.iconWidth);
    expect(StyleSheet.flatten(image.parent!.props.style).width).toBe(
      strings.styles.authHeader.badgeSize,
    );
  });

  it('uses the signup palette when variant is signup', async () => {
    const tree = await renderBrandHeader({ variant: 'signup' });

    const headers = tree.root
      .findAllByType(View)
      .map((view) => styleColor(view.props.style))
      .filter((color): color is string => color === theme.colors.accent);

    expect(headers.length).toBeGreaterThan(0);

    const image = tree.root.findByType(Image);
    expect(StyleSheet.flatten(image.parent!.props.style).backgroundColor).toBe(
      theme.colors.iconBg,
    );
  });
});

function styleColor(style: unknown): string | null {
  const flat = StyleSheet.flatten(style) as { backgroundColor?: string };
  return flat.backgroundColor ?? null;
}
