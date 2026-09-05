import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, fonts, spacing, typography }: Theme) =>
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
    rows: {
      gap: spacing.sm + 2,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
    },
    detailLabel: {
      ...typography.wrap,
      flex: 1,
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    detailValue: {
      ...typography.wrap,
      flex: 2,
      fontFamily: fonts.regular,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    statusOpenText: {
      fontFamily: fonts.semibold,
      color: colors.error,
    },
    statusResolvedText: {
      fontFamily: fonts.semibold,
      color: colors.green,
    },
    loadingOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      backgroundColor: colors.overlay,
      elevation: 40,
      zIndex: 40,
    },
    loadingLabel: {
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
  });
