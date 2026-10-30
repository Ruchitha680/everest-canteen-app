import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, dimensions, spacing, radius, typography }: Theme,
  sizes: { scale: (base: number) => number; phone: boolean } = {
    scale: (base: number) => Math.round(base),
    phone: false,
  },
) => {
  const s = sizes.scale;
  const actionPillHeight = s(spacing.lg + 22);
  return StyleSheet.create({
    card: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderRadius: radius.ticketCard,
      borderWidth: 1,
      padding: s(spacing.lg + 6),
      minHeight: s(140),
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      alignSelf: 'center',
      overflow: 'hidden',
    },
    dotGutter: {
      marginRight: spacing.md,
    },
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginTop: 8,
    },
    dotOpen: {
      backgroundColor: colors.error,
    },
    dotResolved: {
      backgroundColor: colors.success,
    },
    cardBody: {
      flex: 1,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.xs,
    },
    titlePressable: {
      flex: 1,
      minWidth: 0,
    },
    cardActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      flexShrink: 0,
    },
    editIconButton: {
      padding: spacing.sm,
      borderRadius: radius.button,
    },
    title: {
      ...typography.wrap,
      fontFamily: typography.family.bold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.heading,
    },
    metaStack: {
      alignItems: 'flex-start',
      gap: spacing.md + 2,
      marginTop: spacing.md,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    metaLine: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    location: {
      ...typography.wrap,
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.muted,
      flex: 1,
    },
    metaTimeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexShrink: 0,
      ...(sizes.phone ? { flexBasis: '100%' } : {}),
    },
    time: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.muted,
      flexShrink: 0,
    },
    resolvePill: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: actionPillHeight,
      borderWidth: 1,
      borderColor: colors.green,
      backgroundColor: colors.lightGreen,
      borderRadius: radius.button,
      paddingHorizontal: spacing.md,
      flexShrink: 1,
      minWidth: 0,
      maxWidth: '100%',
    },
    resolveLabel: {
      flexShrink: 1,
      minWidth: 0,
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.green,
      textAlign: 'center',
    },
    actionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: actionPillHeight,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.actionBg,
      borderRadius: radius.button,
      paddingHorizontal: spacing.md,
      flexShrink: 1,
      minWidth: 0,
      maxWidth: '100%',
    },
    actionLabel: {
      flexShrink: 1,
      minWidth: 0,
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    raisedByBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    raisedByText: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
  });
};

export type TicketCardStyles = ReturnType<typeof createStyles>;
