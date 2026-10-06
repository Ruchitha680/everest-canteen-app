import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography }: Theme,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderRadius: s(30),
      borderWidth: 1,
      borderColor: colors.cardBorderWarm,
      overflow: 'hidden',
    },
    rowFrame: {
      overflow: 'hidden',
    },
    warningRow: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.sm,
    },
    requestBlock: {
      marginHorizontal: spacing.lg,
      marginBottom: spacing.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      gap: 2,
      alignSelf: 'stretch',
      backgroundColor: colors.accentSoft,
      borderRadius: radius.control,
      borderLeftWidth: 2,
      borderLeftColor: colors.accent,
    },
    requestLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.accent,
    },
    requestText: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
      ...typography.wrap,
    },
    customizeButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      alignSelf: 'flex-start',
      marginHorizontal: spacing.lg,
      marginBottom: spacing.sm,
      paddingVertical: spacing.xs,
    },
    customizeLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.accent,
    },
  });
};
