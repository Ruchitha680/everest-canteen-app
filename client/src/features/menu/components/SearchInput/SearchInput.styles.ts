import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      height: 52,
      backgroundColor: colors.searchBg,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: radius.pillControl,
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
      color: colors.text,
      paddingVertical: 0,
      outlineWidth: 0,
      outlineColor: 'transparent',
    },
  });
