import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  dimensions,
  fonts,
  spacing,
  radius,
}: Theme) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderColor: colors.cardBorder,
      borderRadius: radius.ticketCard,
      borderWidth: 1,
      padding: spacing.lg + 6,
      minHeight: 140,
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      alignSelf: 'center',
    },
    dotGutter: {
      marginRight: spacing.md,
    },
    statusDot: {
      width: 15,
      height: 15,
      borderRadius: 7.5,
      marginTop: 7,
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
    editIconButton: {
      position: 'absolute',
      top: 0,
      right: 0,
      padding: spacing.sm,
      borderRadius: radius.button,
      zIndex: 1,
    },
    title: {
      fontFamily: fonts.nunitoBold,
      fontSize: 22,
      lineHeight: 28,
      color: colors.heading,
    },
    metaStack: {
      alignItems: 'flex-start',
      gap: spacing.xl - 4,
      marginTop: spacing.md,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    metaLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    clockIcon: {
      marginLeft: spacing.xl,
    },
    location: {
      fontFamily: fonts.nunitoRegular,
      fontSize: 17,
      lineHeight: 23,
      color: colors.muted,
    },
    time: {
      fontFamily: fonts.nunitoRegular,
      fontSize: 16,
      lineHeight: 22,
      color: colors.muted,
    },
    badge: {
      alignSelf: 'flex-start',
      borderRadius: radius.statusPill,
      paddingHorizontal: spacing.md + 2,
      paddingVertical: spacing.xs + 2,
    },
    badgeOpen: {
      backgroundColor: colors.lightDelete,
    },
    badgeOpenText: {
      fontFamily: fonts.nunitoSemibold,
      fontSize: 15,
      color: colors.error,
    },
    badgeResolved: {
      backgroundColor: colors.lightGreen,
    },
    badgeResolvedText: {
      fontFamily: fonts.nunitoSemibold,
      fontSize: 15,
      color: colors.green,
    },
    resolvePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: colors.greenBorder,
      backgroundColor: colors.lightGreen,
      borderRadius: radius.button,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    resolveLabel: {
      fontFamily: fonts.nunitoSemibold,
      fontSize: 13,
      color: colors.green,
    },
    actionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.actionBg,
      borderRadius: radius.button,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    actionLabel: {
      fontFamily: fonts.nunitoSemibold,
      fontSize: 13,
      color: colors.textSecondary,
    },
    raisedByBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    raisedByText: {
      fontFamily: fonts.nunitoRegular,
      fontSize: 13,
      color: colors.textSecondary,
    },
  });
