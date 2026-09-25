import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dimensions } from '../../../theme/dimensions';
import { scale as scaleByWidth } from '../../../utils/responsive';
import { useTheme } from '../../../theme/ThemeProvider';
import { createStyles } from '../components/LoginScreen/LoginScreen.styles';

/**
 * Single source for the Login screen's responsive styles: the compact
 * breakpoint, safe-area insets and the width-based scale function are all
 * derived here so the screen and its form/header share one configuration.
 */
export function useLoginStyles() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width <= dimensions.mobileMaxWidth;

  const styles = useMemo(
    () =>
      createStyles(
        theme,
        isCompact,
        insets.top,
        insets.bottom,
        (base: number) => scaleByWidth(width, base),
      ),
    [theme, isCompact, insets.top, insets.bottom, width],
  );

  return styles;
}
