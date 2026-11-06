import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import type { Responsive } from '../../../../utils/responsive';

export function createStyles(theme: Theme, responsive: Responsive) {
  const { colors, profile, typography } = theme;
  const labelSize = responsive.scale(profile.sectionLabelSize);
  const rowSize = responsive.scale(profile.valueSize);

  return StyleSheet.create({
    headerRow: {
      paddingHorizontal: profile.cardPaddingX,
      paddingVertical: profile.legalHeaderPaddingY,
      borderBottomWidth: profile.hairline,
      borderBottomColor: colors.profileDivider,
    },
    headerText: {
      fontFamily: typography.family.medium,
      fontSize: labelSize,
      lineHeight: typography.lineHeightFor(labelSize),
      color: colors.muted,
    },
    legalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: profile.cardPaddingX,
      paddingVertical: profile.cardPaddingY,
      borderBottomWidth: profile.hairline,
      borderBottomColor: colors.profileDivider,
    },
    rowLast: {
      borderBottomWidth: 0,
    },
    legalText: {
      flex: 1,
      fontFamily: typography.family.bold,
      fontSize: rowSize,
      lineHeight: typography.lineHeightFor(rowSize),
      color: colors.heading,
      ...typography.wrap,
    },
  });
}
