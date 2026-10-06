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
      backgroundColor: colors.card,
      borderRadius: radius.category,
      borderWidth: 1.2,
      borderColor: colors.accent,
    },
    requestText: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.xs,
      color: colors.accent,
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
      paddingHorizontal: spacing.sm,
      borderWidth: 1.2,
      borderColor: colors.accent,
      borderRadius: radius.category,
    },
    customizeLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.accent,
    },
  });
};
