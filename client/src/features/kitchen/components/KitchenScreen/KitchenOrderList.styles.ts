import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, fonts, radius, spacing, typography }: Theme,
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
      fontFamily: fonts.extrabold,
      fontSize: 15,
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
      fontFamily: fonts.regular,
      fontSize: s(typography.size.md),
      color: colors.muted,
      textAlign: 'center',
    },
    notice: {
      fontFamily: fonts.medium,
      fontSize: s(typography.size.md),
      color: colors.heading,
      textAlign: 'center',
      paddingHorizontal: spacing.xl,
    },
  });
};
