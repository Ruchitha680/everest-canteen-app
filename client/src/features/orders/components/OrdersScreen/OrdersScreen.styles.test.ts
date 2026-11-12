import { StyleSheet } from 'react-native';

import { getTheme } from '../../../../theme/theme';
import {
  createOrdersSegmentOverrides,
  createStyles,
} from './OrdersScreen.styles';

describe('OrdersScreen responsive styles', () => {
  const theme = getTheme('light');

  it('uses compact tab metrics and padding on narrow screens', () => {
    const overrides = createOrdersSegmentOverrides(theme, { compact: true });
    const track = StyleSheet.flatten(overrides.track);
    const label = StyleSheet.flatten(overrides.label);
    const body = StyleSheet.flatten(
      createStyles(theme, { compact: true }).body,
    );

    expect(track.width).toBe('100%');
    expect(track.maxWidth).toBeUndefined();
    expect(track.minHeight).toBe(54);
    expect(track.borderRadius).toBe(999);
    expect(track.borderWidth).toBe(1);
    expect(track.borderColor).toBe(theme.colors.textOnSurface);
    expect(track.padding).toBe(theme.spacing.xs);
    expect(label.fontSize).toBe(theme.typography.size[14]);
    expect(body.paddingHorizontal).toBe(theme.spacing.lg);
  });

  it('uses regular tab metrics and padding on wide screens', () => {
    const overrides = createOrdersSegmentOverrides(theme, { compact: false });
    const track = StyleSheet.flatten(overrides.track);
    const label = StyleSheet.flatten(overrides.label);
    const body = StyleSheet.flatten(
      createStyles(theme, { compact: false }).body,
    );

    expect(track.minHeight).toBe(64);
    expect(track.borderRadius).toBe(999);
    expect(track.borderWidth).toBe(1);
    expect(track.borderColor).toBe(theme.colors.textOnSurface);
    expect(track.padding).toBe(theme.spacing.xs);
    expect(label.fontSize).toBe(theme.typography.size.md);
    expect(body.paddingHorizontal).toBe(theme.spacing.xl);
  });

  it('paints the active status tab with the brand accent and ink label', () => {
    const overrides = createOrdersSegmentOverrides(theme, { compact: false });
    const active = StyleSheet.flatten(overrides.segmentActive);
    const activeLabel = StyleSheet.flatten(overrides.labelActive);
    const activeBadge = StyleSheet.flatten(overrides.badgeActive);
    const activeBadgeText = StyleSheet.flatten(overrides.badgeTextActive);

    expect(active.backgroundColor).toBe(theme.colors.accent);
    expect(activeLabel.color).toBe(theme.colors.onPrimary);
    expect(activeBadge.backgroundColor).toBe(theme.colors.textOnAccent);
    expect(activeBadgeText.color).toBe(theme.colors.onPrimary);
  });

  it('keeps the accent active tab readable in dark mode', () => {
    const dark = getTheme('dark');
    const overrides = createOrdersSegmentOverrides(dark, { compact: false });
    const active = StyleSheet.flatten(overrides.segmentActive);
    const activeLabel = StyleSheet.flatten(overrides.labelActive);
    const inactiveLabel = StyleSheet.flatten(overrides.label);

    expect(active.backgroundColor).toBe(dark.colors.accent);
    expect(activeLabel.color).toBe(dark.colors.onPrimary);
    expect(inactiveLabel.color).toBe(dark.palette.white);
  });
});
