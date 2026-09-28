import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export function createStyles(theme: Theme) {
  const { colors, fonts, spacing, typography } = theme;

  return StyleSheet.create({
    notificationRow: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      flexWrap: 'nowrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.md,
    },
    notificationIcon: {
      marginRight: spacing.md,
      alignSelf: 'center',
    },
    notificationLabel: {
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    notificationLabelGroup: {
      flex: 1,
      alignItems: 'flex-start',
      justifyContent: 'center',
    },
    switchControl: {
      // Android's native Switch has a fixed footprint; scale shrinks it.
      transform: [{ scale: 0.8 }],
    },
    notificationHintWrap: {
      alignSelf: 'stretch',
      paddingBottom: spacing.md,
    },
    notificationHintText: {
      fontSize: typography.size.sm,
      color: colors.muted,
      lineHeight: 18,
    },
  });
}
