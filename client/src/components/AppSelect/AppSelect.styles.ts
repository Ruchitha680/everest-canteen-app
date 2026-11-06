import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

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
      borderColor: colors.inputBorder,
      borderRadius: radius.field,
      paddingVertical: spacing.md - 2,
      paddingHorizontal: spacing.lg,
      zIndex: 2,
    },
    value: {
      flex: 1,
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    placeholder: {
      color: colors.placeholder,
    },
    dropdownLayer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 10,
    },
    dropdownBackdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 10,
    },
    list: {
      position: 'absolute',
      zIndex: 20,
      backgroundColor: colors.inputBg,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: radius.control,
      overflow: 'hidden',
      ...shadow,
      elevation: 8,
    },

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
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.text,
    },
  });
