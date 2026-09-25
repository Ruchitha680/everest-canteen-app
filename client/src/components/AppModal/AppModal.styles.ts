import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, shadow, dimensions }: Theme,
  /** Viewport width, used to inset the mobile dialog from the screen edges. */
  viewportWidth: number,
) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: colors.overlay,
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
      // Keep an even inset from the screen edges on narrow/web viewports so
      // the dialog reads as a centered card instead of stretching edge-to-edge.
      maxWidth: Math.min(
        dimensions.modalDialogMaxWidth,
        Math.max(0, viewportWidth - spacing.xl * 2),
      ),
      borderRadius: radius.card,
      paddingTop: spacing.xl,
      paddingHorizontal: spacing.xl,
      paddingBottom: spacing.xl,
      ...shadow,
      elevation: 24,
    },
  });
