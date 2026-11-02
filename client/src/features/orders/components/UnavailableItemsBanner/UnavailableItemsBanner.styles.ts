import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, spacing, typography }: Theme,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      marginBottom: spacing.lg,
      backgroundColor: colors.accentSoft,
      borderRadius: s(18),
      borderWidth: 1,
      borderColor: colors.accent,
    },
    icon: {
      marginTop: 1,
    },
    textColumn: {
      flex: 1,
      minWidth: 0,
      gap: spacing.xs,
    },
    heading: {
      ...typography.wrap,
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.heading,
    },
    body: {
      ...typography.wrap,
      fontFamily: typography.family.regular,
      fontSize: typography.size.xs,
      lineHeight: typography.lineHeight[12],
      color: colors.textSecondary,
    },
    closeButton: {
      width: 24,
      height: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
};
