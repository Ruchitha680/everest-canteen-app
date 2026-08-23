import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, fonts, spacing, radius }: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderColor: colors.cardBorder,
      borderRadius: radius.field,
      borderWidth: 1,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    title: {
      fontFamily: fonts.semibold,
      fontSize: 16,
      color: colors.heading,
    },
    location: {
      fontFamily: fonts.regular,
      fontSize: 13,
      color: colors.textSecondary,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.xs,
    },
    time: {
      fontFamily: fonts.regular,
      fontSize: 12,
      color: colors.muted,
    },
    badge: {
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
      fontSize: 12,
      color: colors.green,
    },
    badgeResolved: {
      backgroundColor: colors.actionBg,
      borderColor: colors.border,
    },
    badgeResolvedText: {
      fontFamily: fonts.medium,
      fontSize: 12,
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
