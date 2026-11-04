import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import { BREAKPOINTS } from '../../../../utils/responsive';

export const createStyles = (
  { colors, dimensions, spacing, radius, typography }: Theme,
  sizes: {
    scale: (base: number) => number;
    phone: boolean;
    width?: number;
  } = {
    scale: (base: number) => Math.round(base),
    phone: false,
  },
) => {
  const s = sizes.scale;
  const narrow =
    sizes.phone &&
    (sizes.width ?? Number.POSITIVE_INFINITY) < BREAKPOINTS.narrowPhone;
  const actionGap = narrow
    ? spacing.xs / 2
    : sizes.phone
      ? spacing.xs
      : spacing.sm;
  const actionPaddingX = narrow
    ? spacing.xs / 2
    : sizes.phone
      ? spacing.xs
      : spacing.md;
  const actionFontSize = narrow
    ? typography.size[11]
    : sizes.phone
      ? typography.size[12]
      : typography.size.sm;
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
      fontFamily: typography.family.semibold,
      fontSize: typography.size[18],
      lineHeight: typography.lineHeight[18],
      color: colors.heading,
    },
    metaStack: {
      alignItems: 'flex-start',
      gap: spacing.md + 2,
      marginTop: spacing.md,
    },
    actionRow: {
      flexDirection: 'row',
      flexWrap: 'nowrap',
      alignItems: 'center',
      gap: actionGap,
      width: '100%',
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
      paddingHorizontal: actionPaddingX,
      flexShrink: 1,
      minWidth: 0,
      maxWidth: '100%',
      ...(sizes.phone ? { flexGrow: 1 } : {}),
    },
    resolveLabel: {
      flexShrink: 1,
      minWidth: 0,
      fontFamily: typography.family.semibold,
      fontSize: actionFontSize,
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
      paddingHorizontal: actionPaddingX,
      flexShrink: 1,
      minWidth: 0,
      maxWidth: '100%',
      ...(sizes.phone ? { flexGrow: 1 } : {}),
    },
    actionLabel: {
      flexShrink: 1,
      minWidth: 0,
      fontFamily: typography.family.semibold,
      fontSize: actionFontSize,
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
