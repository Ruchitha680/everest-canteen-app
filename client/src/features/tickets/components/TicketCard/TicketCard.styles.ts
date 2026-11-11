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
    ? spacing.xs
    : sizes.phone
      ? spacing.lg
      : spacing.md;
  const actionFontSize = narrow
    ? typography.size[11]
    : sizes.phone
      ? typography.size[12]
      : typography.size.sm;
  const actionPillHeight = s(spacing.lg + 28);
  return StyleSheet.create({
    card: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderRadius: s(24),
      padding: s(spacing.lg + 4),
      minHeight: s(170),
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      alignSelf: 'center',
      overflow: 'hidden',
      ...({
        elevation: 2,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      } as const),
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
      gap: spacing.sm + 1,
      flexShrink: 0,
    },
    editIconButton: {
      width: s(44),
      height: s(44),
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.heading,
      borderRadius: s(22),
    },
    deleteIconButton: {
      width: s(44),
      height: s(44),
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.heading,
      borderRadius: s(22),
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
      gap: spacing.md,
      marginTop: spacing.md,
    },
    descriptionRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      width: '100%',
    },
    metaIconColumn: {
      width: s(24),
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    description: {
      ...typography.wrap,
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[18],
      color: colors.muted,
      flex: 1,
    },
    actionRow: {
      flexDirection: 'row',
      flexWrap: 'nowrap',
      alignItems: 'center',
      gap: actionGap,
      width: '100%',
      marginTop: spacing.xs,
      marginLeft: -(10 + spacing.md),
    },
    metaLine: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      flexWrap: 'wrap',
    },
    location: {
      ...typography.wrap,
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.muted,
      flexShrink: 1,
      minWidth: 0,
    },
    metaTimeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginLeft: sizes.phone ? 0 : spacing.sm,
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
      borderColor: colors.heading,
      backgroundColor: colors.actionBg,
      borderRadius: radius.button,
      paddingHorizontal: actionPaddingX,
      flexShrink: sizes.phone ? 0 : 1,
      minWidth: 0,
      maxWidth: '100%',
      ...(sizes.phone ? { flexGrow: 1 } : {}),
    },
    actionLabel: {
      flexShrink: sizes.phone ? 0 : 1,
      minWidth: 0,
      fontFamily: typography.family.semibold,
      fontSize: actionFontSize,
      color: colors.heading,
      textAlign: 'center',
    },
  });
};

export type TicketCardStyles = ReturnType<typeof createStyles>;
