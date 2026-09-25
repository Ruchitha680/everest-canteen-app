import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dimensions } from '../../../theme/dimensions';
import { scale as scaleByWidth } from '../../../utils/responsive';
import { useTheme } from '../../../theme/ThemeProvider';
import { createStyles } from '../../../screen/VerifyScreen.styles';

/**
 * Single source for the Verify screen's responsive styles so the screen and
 * its form/interstitial share one configuration.
 */
export function useVerifyStyles() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width <= dimensions.mobileMaxWidth;

  const styles = useMemo(
    () =>
      createStyles(theme, isCompact, insets.top, (base: number) =>
        scaleByWidth(width, base),
      ),
    [theme, isCompact, insets.top, width],
  );

  return styles;
}
