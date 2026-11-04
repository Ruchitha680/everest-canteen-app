import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography }: Theme,
  _isCompact = false,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    list: {
      flex: 1,
    },
    heading: {
      fontFamily: typography.family.display,
      fontSize: typography.size[22],
      lineHeight: typography.lineHeight[22],
      color: colors.heading,
      marginBottom: spacing.lg,
    },
    emptyShell: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorderWarm,
      borderRadius: radius.card,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },
    emptyCard: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: s(160),
    },
    emptyText: {
      color: colors.muted,
      textAlign: 'center',
      fontSize: typography.size.md,
    },
    notice: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.heading,
      textAlign: 'center',
      paddingHorizontal: spacing.xl,
    },
  });
};
