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
    summaryCard: {
      marginTop: spacing.lg,
      paddingTop: spacing.md,
      backgroundColor: colors.card,
      borderRadius: s(30),
      borderWidth: 1,
      borderColor: colors.cardBorderWarm,
      overflow: 'hidden',
    },
    rows: {
      gap: spacing.md,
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
      color: colors.accent,
      ...typography.wrap,
      fontSize: typography.size.xs,
      lineHeight: typography.lineHeight[12],
    },
    actionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      marginHorizontal: spacing.lg,
      marginTop: spacing.xs,
      marginBottom: spacing.md,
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
      minHeight: 40,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.lg,
      borderWidth: 1.5,
      borderColor: colors.accent,
      borderRadius: radius.field,
      backgroundColor: colors.actionBg,
    },
    noteLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.accent,
      flexShrink: 1,
    },
  });
};
