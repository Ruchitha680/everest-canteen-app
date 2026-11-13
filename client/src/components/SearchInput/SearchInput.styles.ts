import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({
  colors,
  dimensions,
  radius,
  spacing,
  typography,
}: Theme) =>
  StyleSheet.create({
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
      width: '100%',
      gap: spacing.sm,
      height: dimensions.searchFieldHeight,
      backgroundColor: colors.searchBg,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: radius.control,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.md,
    },
    fieldFocused: {
      borderColor: colors.accent,
    },
    input: {
      flex: 1,
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeightFor(typography.size.md),
      color: colors.text,
      paddingVertical: 0,
      outlineWidth: 0,
      outlineColor: 'transparent',
    },
  });
