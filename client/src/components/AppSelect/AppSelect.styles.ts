import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';
import { fonts } from '../../theme/fonts';

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  shadow,
}: Theme) =>
  StyleSheet.create({
    wrap: {
      position: 'relative',
    },
    trigger: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.field,
      paddingVertical: spacing.md - 2,
      paddingHorizontal: spacing.lg,
      zIndex: 2,
    },
    value: {
      flex: 1,
      fontFamily: fonts.nunitoRegular,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    placeholder: {
      color: colors.muted,
    },
    /* Invisible full-screen press-catcher living in the dropdown's own
       modal layer; taps anywhere outside the option list close it. */
    dropdownBackdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },
    /* Floating card positioned at window coordinates inside the dropdown's
       transparent modal layer — above every host surface — scrolling
       internally past its cap. */
    list: {
      position: 'absolute',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.control,
      overflow: 'hidden',
      ...shadow,
      elevation: 8,
    },
    /* Neutralizes the inline-anchor leftovers (`right`, margin) since the
       floating layer positions purely by measured left/width/top|bottom. */
    listFloating: {
      right: undefined,
      marginTop: 0,
    },
    listContent: {
      paddingVertical: spacing.xs,
    },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.lg,
    },
    optionLabel: {
      flex: 1,
      fontFamily: fonts.nunitoRegular,
      fontSize: typography.size.sm,
      color: colors.text,
    },
  });
