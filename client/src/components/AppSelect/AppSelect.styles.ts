import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';
import { dimensions } from '../../theme/dimensions';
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
    /* Transparent press-catcher spanning the select; taps anywhere else in
       the hosting modal are handled by the modal panel itself. */
    backdrop: {
      position: 'absolute',
      top: -spacing.sm,
      left: -spacing.sm,
      right: -spacing.sm,
      bottom: -spacing.sm,
      zIndex: 1,
    },
    /* Anchored to the trigger inside the surrounding card — never a
       viewport-fixed overlay — and scrolls internally past its cap. */
    list: {
      position: 'absolute',
      top: '100%',
      left: 0,
      right: 0,
      marginTop: spacing.xs,
      zIndex: 3,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.control,
      overflow: 'hidden',
      ...shadow,
      elevation: 8,
    },
    listUp: {
      top: undefined,
      bottom: '100%',
      marginTop: 0,
      marginBottom: spacing.xs,
    },
    listScroll: {
      flexGrow: 0,
      maxHeight: dimensions.dropdownListMaxHeight,
    },
    listContent: {
      paddingVertical: spacing.xs,
    },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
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
