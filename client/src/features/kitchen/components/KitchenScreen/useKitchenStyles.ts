import { useResponsive } from '../../../../utils/responsive';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './KitchenScreen.styles';

export function useKitchenStyles(isCompact: boolean) {
  const theme = useTheme();
  const responsive = useResponsive();

  return createStyles(theme, isCompact, { scale: responsive.scale });
}
