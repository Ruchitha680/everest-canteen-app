import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import type { Responsive } from '../../../../utils/responsive';

export function createStyles(theme: Theme, responsive: Responsive) {
  const { colors, profile, spacing, typography } = theme;
  const labelSize = responsive.scale(profile.valueSize);

  return StyleSheet.create({
    notificationRow: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      flexWrap: 'nowrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: profile.cardPaddingX,
      paddingVertical: profile.cardPaddingY,
    },
    notificationLabelGroup: {
      flex: 1,
      alignItems: 'flex-start',
      justifyContent: 'center',
    },
    notificationLabel: {
      fontFamily: typography.family.bold,
      fontSize: labelSize,
      lineHeight: typography.lineHeightFor(labelSize),
      color: colors.heading,
    },
    switchControl: {
      marginLeft: spacing.md,
    },
    notificationHintWrap: {
      alignSelf: 'stretch',
      paddingHorizontal: profile.cardPaddingX,
      paddingBottom: profile.cardPaddingY,
    },
    notificationHintText: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.muted,
      ...typography.wrap,
    },
  });
}
