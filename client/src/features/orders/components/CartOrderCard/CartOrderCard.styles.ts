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
    productCard: {
      width: '100%',
      backgroundColor: colors.card,
      borderRadius: s(22),
      borderWidth: 1,
      borderColor: colors.cardBorderWarm,
    },
    rows: {
      gap: spacing.md,
    },
    warningList: {
      gap: spacing.sm,
      marginTop: spacing.lg,
    },
    warningRow: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.sm,
    },
    noteCard: {
      width: '100%',
      marginTop: spacing.md,
      padding: spacing.lg,
      gap: spacing.sm,
      backgroundColor: colors.card,
      borderRadius: s(22),
      borderWidth: 1,
      borderColor: colors.cardBorderWarm,
    },
    noteHeading: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.heading,
      ...typography.wrap,
    },
    noteText: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.textSecondary,
      ...typography.wrap,
    },
    noteEditButton: {
      alignSelf: 'flex-start',
      justifyContent: 'center',
      minHeight: 28,
    },
    noteEditLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.heading,
      textDecorationLine: 'underline',
    },
    actionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      marginTop: spacing.lg,
    },
    addMoreButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      flexShrink: 1,
      minHeight: 40,
      paddingVertical: spacing.sm,
    },
    addMoreLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.heading,
      flexShrink: 1,
    },
    noteButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      minHeight: 36,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderWidth: 1.5,
      borderColor: colors.heading,
      borderRadius: radius.control,
      backgroundColor: colors.actionBg,
    },
    noteLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.heading,
      flexShrink: 1,
    },
  });
};
