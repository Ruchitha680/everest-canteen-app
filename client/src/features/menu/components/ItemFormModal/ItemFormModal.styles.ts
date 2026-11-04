import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const FIELD_BOX_HEIGHT = 46;

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  palette,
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
      gap: spacing.md,
    },
    field: {
      marginBottom: 0,
    },
    fieldBlock: {
      gap: spacing.sm,
      marginBottom: spacing.lg,
    },
    label: {
      ...typography.textStyles.fieldLabel,
    },
    inputLabel: {
      ...typography.textStyles.fieldLabel,
      marginBottom: spacing.xs,
    },
    title: {
      ...typography.textStyles.modalHeading,
      marginBottom: 0,
    },
    fieldRow: {
      flexDirection: 'row',
      gap: spacing.xl,
      width: '80%',
    },
    halfField: {
      flex: 1,
      gap: spacing.xs,
    },
    priceField: {
      flex: 0.85,
    },
    stepperShell: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: radius.field,
      overflow: 'hidden',
      height: FIELD_BOX_HEIGHT,
    },
    quantityValue: {
      flex: 1.5,
      minWidth: 44,
      paddingLeft: spacing.lg,
      paddingRight: spacing.sm,
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.text,
    },
    quantityDivider: {
      width: 1,
      alignSelf: 'stretch',
      backgroundColor: colors.inputBorder,
    },
    quantityAction: {
      flex: 1,
      alignSelf: 'stretch',
      alignItems: 'center',
      justifyContent: 'center',
    },
    quantityActionPressed: {
      backgroundColor: colors.actionBg,
    },
    quantityActionDisabled: {
      opacity: 0.4,
    },
    quantitySymbol: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size[16],
      color: colors.accent,
    },
    quantitySymbolDisabled: {
      color: colors.disabled,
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
      aspectRatio: 1,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.accent,
      borderRadius: radius.control,
      overflow: 'hidden',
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
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    photoNotice: {
      fontFamily: typography.family.medium,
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
    photoCard: {
      borderWidth: 2,
      borderColor: palette.white,
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      padding: spacing.md,
      gap: spacing.md,
    },
    photoUploadRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.md,
      alignItems: 'stretch',
    },
    photoPreviewColumn: {
      flexGrow: 0,
      flexBasis: 104,
      minWidth: 96,
      maxWidth: 116,
    },
    photoInfoColumn: {
      flexGrow: 1,
      flexBasis: 160,
      minWidth: 140,
      justifyContent: 'space-between',
    },
    photoNameText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.heading,
    },
    photoDropFormats: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    changePhotoButton: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      marginTop: 'auto',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.lg,
      borderRadius: radius.field,
      borderWidth: 1,
      borderColor: colors.accent,
      backgroundColor: colors.card,
    },
    changePhotoButtonPressed: {
      opacity: 0.8,
    },
    changePhotoButtonText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.accent,
    },
    changePhotoButtonSpinner: {
      marginLeft: spacing.sm,
    },
    errorText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.error,
    },
    actionsRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
    button: {
      alignItems: 'center',
      justifyContent: 'center',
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
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    primaryLabel: {
      color: colors.textOnAccent,
    },
  });
