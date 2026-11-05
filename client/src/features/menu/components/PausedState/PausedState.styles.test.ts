import { StyleSheet } from 'react-native';

import { getTheme } from '../../../../theme/theme';
import {
  BREAKPOINTS,
  contentGutter,
  type Responsive,
} from '../../../../utils/responsive';
import { createStyles } from './PausedState.styles';

function responsiveFor(width: number): Responsive {
  return {
    width,
    height: 800,
    scale: (base) => Math.round(base),
    gutter: contentGutter(width),
    isCompact: width <= BREAKPOINTS.tablet,
    isPhone: width < BREAKPOINTS.phone,
    isTablet: width >= BREAKPOINTS.phone && width <= BREAKPOINTS.tablet,
    isDesktop: width > BREAKPOINTS.tablet,
  };
}

describe('PausedState responsive styles', () => {
  const theme = getTheme('light');

  it('keeps the icon and text compact on phones', () => {
    const styles = createStyles(theme, responsiveFor(390));
    const iconCircle = StyleSheet.flatten(styles.iconCircle);
    const title = StyleSheet.flatten(styles.title);
    const body = StyleSheet.flatten(styles.body);

    expect(iconCircle.width).toBe(52);
    expect(title.fontSize).toBe(theme.typography.size.lg);
    expect(body.fontSize).toBe(theme.typography.size.sm);
  });

  it('increases the icon and text size on tablets', () => {
    const styles = createStyles(theme, responsiveFor(768));
    const iconCircle = StyleSheet.flatten(styles.iconCircle);
    const title = StyleSheet.flatten(styles.title);
    const body = StyleSheet.flatten(styles.body);

    expect(iconCircle.width).toBe(64);
    expect(title.fontSize).toBe(theme.typography.size.xl);
    expect(body.fontSize).toBe(theme.typography.size.md);
  });

  it('uses the largest icon and text scale on desktops', () => {
    const styles = createStyles(theme, responsiveFor(1200));
    const iconCircle = StyleSheet.flatten(styles.iconCircle);
    const title = StyleSheet.flatten(styles.title);
    const body = StyleSheet.flatten(styles.body);

    expect(iconCircle.width).toBe(76);
    expect(title.fontSize).toBe(theme.typography.size[28]);
    expect(body.fontSize).toBe(theme.typography.size[18]);
  });
});
