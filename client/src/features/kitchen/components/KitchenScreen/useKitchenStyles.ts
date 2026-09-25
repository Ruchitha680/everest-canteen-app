import { useResponsive } from '../../../../utils/responsive';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './KitchenScreen.styles';

/**
 * Single source for the Kitchen screen's responsive styles so the screen and
 * its order list share one configuration.
 */
export function useKitchenStyles(isCompact: boolean) {
  const theme = useTheme();
  const responsive = useResponsive();

  return createStyles(theme, isCompact, { scale: responsive.scale });
}
