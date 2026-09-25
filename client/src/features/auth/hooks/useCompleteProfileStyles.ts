import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../../theme/ThemeProvider';
import { createStyles } from '../screens/CompleteProfileScreen/CompleteProfileScreen.styles';

/**
 * Single source for the Complete Profile screen's responsive styles so the
 * screen and its form/redirect views share one configuration.
 */
export function useCompleteProfileStyles() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const styles = useMemo(
    () => createStyles(theme, width, insets.top, insets.bottom),
    [theme, width, insets.top, insets.bottom],
  );

  return styles;
}
