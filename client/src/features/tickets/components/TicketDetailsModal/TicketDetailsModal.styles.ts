import { Platform, StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  fonts,
  spacing,
  radius,
  typography,
  palette,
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
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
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
      flexDirection: 'column',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
      paddingVertical: spacing.sm,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor:
        Platform.OS !== 'web' && colors.card === palette.darkCard
          ? colors.muted
          : colors.borderSoft,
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
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    iconButton: {
      padding: spacing.xs + 2,
      borderRadius: radius.button,
    },
  });
