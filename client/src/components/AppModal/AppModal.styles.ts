import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export function resolveDialogMaxWidth(
  { dimensions, spacing }: Pick<Theme, 'dimensions' | 'spacing'>,
  viewportWidth: number,
  requestedMaxWidth: number = dimensions.modalDialogMaxWidth,
): number {
  return Math.min(
    requestedMaxWidth,
    Math.max(0, viewportWidth - spacing.xl * 2),
  );
}

export const createStyles = (
  { colors, radius, spacing, shadow, dimensions }: Theme,
  viewportWidth: number,
  dialogPaddingVertical: number = spacing.xl,
  dialogRadius: number = radius.card,
) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: colors.overlay,
    },
    overlayTouch: {
      flex: 1,
    },
    sheetSlide: {
      width: '100%',
      maxHeight: '100%',
    },
    avoid: {
      flex: 1,
      width: '100%',
    },
    avoidSheet: {
      justifyContent: 'flex-end',
    },
    avoidCentered: {
      justifyContent: 'center',
    },
    panel: {
      width: '100%',
      maxHeight: '100%',
      alignSelf: 'center',
      backgroundColor: colors.card,
    },
    sheet: {
      maxWidth: dimensions.modalSheetMaxWidth,
      borderTopLeftRadius: radius.card,
      borderTopRightRadius: radius.card,
      paddingTop: spacing.xl,
      paddingHorizontal: spacing.xl,
    },
    dialog: {
      maxWidth: resolveDialogMaxWidth({ dimensions, spacing }, viewportWidth),
      borderRadius: dialogRadius,
      paddingTop: dialogPaddingVertical,
      paddingHorizontal: spacing.xl,
      paddingBottom: dialogPaddingVertical,
      ...shadow,
      elevation: 24,
    },
  });
