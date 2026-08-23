import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, fonts, spacing, radius }: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderColor: colors.cardBorder,
      borderRadius: radius.ticketCard,
      borderWidth: 1,
      padding: spacing.lg + 6,
      minHeight: 140,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: 22,
      lineHeight: 28,
      color: colors.heading,
    },
    locationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.md - 2,
    },
    location: {
      fontFamily: fonts.regular,
      fontSize: 17,
      lineHeight: 23,
      color: colors.muted,
    },
    metaStack: {
      alignItems: 'flex-start',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    timeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm - 2,
    },
    time: {
      fontFamily: fonts.regular,
      fontSize: 16,
      lineHeight: 22,
      color: colors.muted,
    },
    badge: {
      alignSelf: 'flex-start',
      borderWidth: 1,
      borderRadius: radius.statusPill,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
    badgeOpen: {
      backgroundColor: colors.lightGreen,
      borderColor: colors.greenBorder,
    },
    badgeOpenText: {
      fontFamily: fonts.medium,
      fontSize: 14,
      color: colors.green,
    },
    badgeResolved: {
      backgroundColor: colors.actionBg,
      borderColor: colors.border,
    },
    badgeResolvedText: {
      fontFamily: fonts.medium,
      fontSize: 14,
      color: colors.muted,
    },
    resolvePill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: colors.greenBorder,
      backgroundColor: colors.lightGreen,
      borderRadius: radius.button,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      marginTop: spacing.sm,
    },
    resolveLabel: {
      fontFamily: fonts.medium,
      fontSize: 13,
      color: colors.green,
    },
  });
