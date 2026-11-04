import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import { dimensions } from '../../../../theme/dimensions';

export function createStyles(theme: Theme) {
  const { colors, spacing, typography } = theme;

  return StyleSheet.create({
    identity: {
      alignItems: 'center',
      paddingVertical: spacing.md,
    },
    circle: {
      width: dimensions.profileCircleSize,
      height: dimensions.profileCircleSize,
      borderRadius: dimensions.profileCircleSize / 2,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    circleInitial: {
      fontFamily: typography.family.display,
      fontSize: typography.size.xxl,
      color: colors.textOnAccent,
    },
    roleBadge: {
      marginTop: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: colors.accentSoft,
      borderRadius: 999,
      paddingHorizontal: spacing.m,
      paddingVertical: spacing.xs,
    },
    roleBadgeText: {
      color: colors.textOnSurface,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s,
      marginTop: spacing.sm,
    },
    identityName: {
      fontFamily: typography.family.display,
      fontSize: typography.size[22],
      lineHeight: typography.lineHeight[22],
      color: colors.heading,
      flexShrink: 1,
    },
  });
}
