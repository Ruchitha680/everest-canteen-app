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
    expect(track.minHeight).toBe(44);
    expect(label.fontSize).toBe(theme.typography.size[12]);
    expect(body.paddingHorizontal).toBe(theme.spacing.lg);
  });

  it('uses regular tab metrics and padding on wide screens', () => {
    const overrides = createOrdersSegmentOverrides(theme, { compact: false });
    const track = StyleSheet.flatten(overrides.track);
    const label = StyleSheet.flatten(overrides.label);
    const body = StyleSheet.flatten(
      createStyles(theme, { compact: false }).body,
    );

    expect(track.minHeight).toBe(52);
    expect(label.fontSize).toBe(theme.typography.size.sm);
    expect(body.paddingHorizontal).toBe(theme.spacing.xl);
  });
});
