import { Platform, StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, spacing, radius, typography, palette }: Theme,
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
      ...typography.textStyles.modalHeading,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexShrink: 0,
    },
    message: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    errorText: {
      fontFamily: typography.family.medium,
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
      paddingVertical: spacing.md,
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
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    detailValue: {
      ...typography.wrap,
      flex: 2,
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    descriptionBlock: {
      gap: spacing.sm,
      padding: spacing.md,
      marginTop: spacing.xs,
      borderRadius: radius.field,
      backgroundColor: colors.inputBg,
    },
    descriptionValue: {
      ...typography.wrap,
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[16],
      color: colors.text,
    },
    loadingOverlay: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      backgroundColor: colors.overlay,
    },
    loadingLabel: {
      fontFamily: typography.family.medium,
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

export type TicketDetailsStyles = ReturnType<typeof createStyles>;
