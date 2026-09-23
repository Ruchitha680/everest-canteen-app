import { Platform, StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, fonts, spacing, radius, typography, palette }: Theme,
  sheetMaxHeight?: number,
) =>
  StyleSheet.create({
    sheet: {
      gap: spacing.md,
      paddingBottom: spacing.sm,
      maxHeight: sheetMaxHeight,
      overflow: 'hidden',
      flexShrink: 0.5,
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
      flexShrink: 0,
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
      flexGrow: 1,
      flexShrink: 1,
    },
    scroll: {
      flexGrow: 1,
      flexShrink: 1,
    },
    footer: {
      flexShrink: 0,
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
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      backgroundColor: colors.overlay,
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
