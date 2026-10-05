import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  fonts,
}: Theme) =>
  StyleSheet.create({
    sheet: {
      gap: spacing.md,
      paddingBottom: spacing.md,
      flexShrink: 1,
    },
    scroll: {
      flexShrink: 1,
    },
    sheetContent: {
      gap: spacing.xs + 2,
    },
    fieldBlock: {
      gap: spacing.xs,
    },
    label: {
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.heading,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: typography.size.lg,
      color: colors.heading,
      marginBottom: spacing.sm,
    },
    fieldRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    halfField: {
      flex: 1,
      gap: spacing.xs,
    },
    stepperSlot: {
      flexDirection: 'row',
    },
    photoTile: {
      borderRadius: radius.control,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    photoPreview: {
      width: '100%',
      height: '100%',
    },
    photoFrame: {
      width: '100%',
      height: 150,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    photoDropTile: {
      width: '100%',
      height: 150,
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.accent,
    },
    photoDropContent: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
    },
    photoDropHint: {
      fontFamily: fonts.medium,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    photoNotice: {
      fontFamily: fonts.medium,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
    },
    photoTileBusy: {
      opacity: 0.5,
    },
    photoBusyVeil: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    photoBusySpinner: {
      transform: [{ scale: 1.1 }],
    },
    photoUploading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    photoUploadingSpinner: {
      marginRight: spacing.xs,
    },
    photoUploadingText: {
      fontFamily: fonts.medium,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
    },
    uploadSuccess: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      paddingVertical: spacing.md,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.success,
    },
    uploadSuccessImage: {
      width: '100%',
      height: 180,
    },
    uploadSuccessRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    uploadSuccessText: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.success,
    },
    errorText: {
      fontFamily: fonts.medium,
      fontSize: typography.size.xs,
      color: colors.error,
    },
    actionsRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
    button: {
      borderRadius: radius.statusPill,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.lg,
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    primaryButton: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    primaryButtonDisabled: {
      backgroundColor: colors.disabledSurface,
      borderColor: colors.disabledSurface,
    },
    buttonLabel: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    primaryLabel: {
      color: colors.textOnAccent,
    },
  });
