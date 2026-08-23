import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, spacing, radius, typography }: Theme) =>
  StyleSheet.create({
    button: {
      width: '100%',
      backgroundColor: colors.accent,
      borderRadius: radius.field,
      paddingVertical: 17,
      paddingHorizontal: spacing.xl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disabled: {
      backgroundColor: colors.disabled,
    },
    title: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.textPrimary,
    },
  });
