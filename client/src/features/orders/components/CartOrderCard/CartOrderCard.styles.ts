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
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginHorizontal: spacing.lg,
      marginBottom: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      alignSelf: 'stretch',
      backgroundColor: colors.card,
      borderRadius: radius.field,
      borderWidth: 1.5,
      borderColor: colors.accent,
    },
    requestText: {
      flex: 1,
      fontFamily: typography.family.regular,
      fontSize: typography.size.xs,
      lineHeight: typography.size.xs + 4,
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
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      borderWidth: 1.5,
      borderColor: colors.accent,
      borderRadius: radius.field,
    },
    customizeLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      lineHeight: typography.size.xs + 4,
      color: colors.accent,
    },
  });
};
