import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radius.field,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.md,
    },
    fieldFocused: {
      borderColor: colors.accent,
    },
    input: {
      flex: 1,
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.text,
      paddingVertical: 0,
      outlineWidth: 0,
      outlineColor: 'transparent',
    },
  });
