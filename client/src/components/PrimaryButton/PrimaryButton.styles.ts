import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, spacing, radius, typography }: Theme) =>
  StyleSheet.create({
    button: {
      width: '100%',
      backgroundColor: colors.accent,
      borderRadius: radius.field,
      paddingVertical: 14,
      paddingHorizontal: spacing.xl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disabled: {
      backgroundColor: colors.disabled,
    },
    title: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.lg,
      color: colors.textPrimary,
    },
  });
