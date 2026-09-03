import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  fonts,
  spacing,
  radius,
  typography,
}: Theme) =>
  StyleSheet.create({
    sheet: {
      gap: spacing.md,
      paddingBottom: spacing.sm,
    },
    heading: {
      fontFamily: fonts.bold,
      fontSize: typography.size.lg,
      color: colors.heading,
    },
    message: {
      fontFamily: fonts.regular,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    errorText: {
      fontFamily: fonts.medium,
      fontSize: typography.size.xs,
      color: colors.error,
    },
    content: {
      gap: spacing.md,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: typography.size.md,
      lineHeight: typography.size.md + 6,
      color: colors.heading,
    },
    rows: {
      gap: spacing.sm + 2,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
    },
    detailLabel: {
      flex: 1,
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    detailValue: {
      flex: 2,
      fontFamily: fonts.regular,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    statusBadge: {
      alignSelf: 'flex-start',
      borderRadius: radius.statusPill,
      paddingHorizontal: spacing.md + 2,
      paddingVertical: spacing.xs + 2,
    },
    statusOpen: {
      backgroundColor: colors.lightDelete,
    },
    statusResolved: {
      backgroundColor: colors.lightGreen,
    },
    statusBadgeText: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
    },
    statusOpenText: {
      color: colors.error,
    },
    statusResolvedText: {
      color: colors.green,
    },
    deleteButton: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: colors.deleteBorder,
      backgroundColor: colors.lightDelete,
      borderRadius: radius.button,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    deleteLabel: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.delete,
    },
  });
