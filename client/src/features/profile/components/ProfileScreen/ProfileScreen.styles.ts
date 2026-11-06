import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import type { Responsive } from '../../../../utils/responsive';

export function createStyles(
  theme: Theme,
  responsive: Responsive,
  bottomInset: number = 0,
) {
  const { colors, dimensions, profile, spacing } = theme;
  const horizontalPadding = responsive.isCompact ? spacing.lg : spacing.xl;

  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.profilePageBg,
    },
    scrollContent: {
      flexGrow: 1,
    },
    content: {
      flexGrow: 1,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: horizontalPadding,
      alignItems: 'center',
      paddingTop: profile.contentTopPadding,
      paddingBottom: profile.contentBottomPadding + bottomInset,
      gap: profile.cardGap,
    },
  });
}
