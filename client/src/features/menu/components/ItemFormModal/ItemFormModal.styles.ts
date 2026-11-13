import {
  Platform,
  StyleSheet,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface ItemFormStyleOptions {
  columnsStacked: boolean;
  contentMaxHeight: number;
}

const webResize =
  Platform.OS === 'web'
    ? ({ resize: 'vertical' } as unknown as TextStyle)
    : undefined;

const disabledCursor =
  Platform.OS === 'web'
    ? ({ cursor: 'not-allowed' } as unknown as ViewStyle)
    : undefined;

export const createStyles = (
  { colors, radius, spacing, typography, dimensions }: Theme,
  { columnsStacked, contentMaxHeight }: ItemFormStyleOptions,
) => {
  const focusRing = `0 0 0 ${dimensions.focusRingWidth}px ${colors.tint}`;

  return StyleSheet.create({
    sheet: {
      flexShrink: 1,
      minHeight: 0,
      maxHeight: contentMaxHeight,
      gap: spacing.md,
    },
    scroll: {
      flexShrink: 1,
      minHeight: 0,
    },
    sheetContent: {
      gap: spacing.lg,
    },
    title: {
      fontFamily: typography.family.displayBold,
      fontSize: typography.size[28],
      lineHeight: typography.lineHeight[28],
      color: colors.heading,
      marginBottom: spacing.xs,
    },
    section: {
      gap: spacing.sm,
    },
    sectionLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.text,
    },
    field: {
      marginBottom: 0,
    },
    fieldBlock: {
      gap: spacing.sm,
    },
    inputLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.text,
      marginBottom: spacing.sm,
    },
    inputShell: {
      height: dimensions.itemFormControlHeight,
      justifyContent: 'center',
      backgroundColor: colors.bgSoft,
      borderWidth: dimensions.borderWidthStrong,
      borderColor: colors.text,
      borderRadius: radius.formControl,
    },
    multilineShell: {
      minHeight: typography.size.lg * 4,
      backgroundColor: colors.bgSoft,
      borderWidth: dimensions.borderWidthStrong,
      borderColor: colors.text,
      borderRadius: radius.formControl,
    },
    inputFocused: {
      borderColor: colors.focus,
      boxShadow: focusRing,
    },
    inputCentered: {
      paddingVertical: 0,
    },
    multilineInput: {
      paddingVertical: spacing.md,
      ...webResize,
    },
    fieldsRow: {
      flexDirection: columnsStacked ? 'column' : 'row',
      gap: spacing.md,
    },
    halfField: {
      flex: columnsStacked ? 0 : 1,
      minWidth: 0,
      gap: spacing.sm,
    },
    stepperShell: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.bgSoft,
      borderWidth: dimensions.borderWidthStrong,
      borderColor: colors.text,
      borderRadius: radius.formControl,
      overflow: 'hidden',
      height: dimensions.itemFormControlHeight,
    },
    quantityValue: {
      flex: 1.5,
      minWidth: 44,
      paddingLeft: spacing.lg,
      paddingRight: spacing.sm,
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.text,
    },
    quantityDivider: {
      width: 1,
      alignSelf: 'stretch',
      backgroundColor: colors.border,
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
    quantityActionFocused: {
      backgroundColor: colors.tint,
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
      color: colors.muted,
    },
    photoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    photoTile: {
      position: 'relative',
      width: dimensions.itemFormPhotoSize,
      height: dimensions.itemFormPhotoSize,
      borderRadius: radius.formControl,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.track,
    },
    photoPreview: {
      width: '100%',
      height: '100%',
    } as ImageStyle,
    photoRemoveButton: {
      position: 'absolute',
      top: spacing.xs,
      right: spacing.xs,
      width: spacing.md * 2,
      height: spacing.md * 2,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.category,
      backgroundColor: 'transparent',
      cursor: 'pointer',
    },
    photoRemoveButtonPressed: {
      opacity: 0.65,
    },
    photoRemoveText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[14],
      color: colors.text,
      textAlign: 'center',
    },
    photoEmptyText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.muted,
      textAlign: 'center',
    },
    uploadButton: {
      flex: 1,
      minHeight: dimensions.itemFormControlHeight,
      height: dimensions.itemFormControlHeight,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radius.formControl,
      borderWidth: dimensions.borderWidthStrong,
      borderStyle: 'dashed',
      borderColor: colors.text,
      backgroundColor: 'transparent',
      cursor: 'pointer',
    },
    uploadButtonPressed: {
      backgroundColor: colors.accentSoft,
    },
    uploadButtonFocused: {
      borderColor: colors.focus,
      boxShadow: focusRing,
    },
    uploadButtonDisabled: {
      opacity: 0.5,
      ...disabledCursor,
    },
    uploadButtonText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.text,
      textAlign: 'center',
    },
    photoHint: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.muted,
    },
    photoNotice: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.muted,
    },
    errorText: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.error,
    },
    chipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    chip: {
      minHeight: dimensions.itemFormChipHeight,
      height: dimensions.itemFormChipHeight,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      borderRadius: radius.statusPill,
      borderWidth: dimensions.borderWidthStrong,
      borderColor: colors.text,
      backgroundColor: 'transparent',
      cursor: 'pointer',
    },
    chipSelected: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    chipFocused: {
      borderColor: colors.focus,
      boxShadow: focusRing,
    },
    chipPressed: {
      opacity: 0.8,
    },
    chipLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.text,
    },
    chipLabelSelected: {
      color: colors.textOnAccent,
    },
    actionsRow: {
      flexDirection: 'row',
      gap: spacing.md,
      width: '100%',
      paddingTop: spacing.xs,
    },
    button: {
      flex: 1,
      minHeight: dimensions.itemFormControlHeight,
      height: dimensions.itemFormControlHeight,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.formControl,
      borderWidth: dimensions.borderWidthStrong,
      borderColor: colors.text,
      backgroundColor: colors.card,
      cursor: 'pointer',
    },
    buttonFocused: {
      borderColor: colors.focus,
      boxShadow: focusRing,
    },
    buttonPressed: {
      opacity: 0.85,
    },
    primaryButton: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    primaryButtonDisabled: {
      backgroundColor: colors.formSaveDisabledBg,
      borderColor: colors.formSaveDisabledBg,
      ...disabledCursor,
    },
    buttonLabel: {
      fontFamily: typography.family.bold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.text,
    },
    primaryLabel: {
      color: colors.textOnAccent,
    },
    primaryLabelDisabled: {
      color: colors.formSaveDisabledText,
    },
  });
};
