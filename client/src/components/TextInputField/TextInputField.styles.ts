import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, spacing, typography, radius }: Theme) =>
  StyleSheet.create({
    container: {
      width: '100%',
      marginBottom: spacing.lg,
    },
    label: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.heading,
      marginBottom: spacing.sm,
    },
    input: {
      backgroundColor: colors.card,
      borderWidth: 2,
      borderColor: colors.inputBorder,
      borderRadius: radius.field,
      paddingHorizontal: spacing.lg,
      paddingVertical: 14,
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.text,
    },
    inputWithTrailing: {
      paddingRight: spacing.xxl + spacing.lg,
    },
    multilineInput: {
      minHeight: typography.size.lg * 4,
      textAlignVertical: 'top',
    },
    trailing: {
      position: 'absolute',
      right: spacing.md,
      top: 0,
      bottom: 0,
      justifyContent: 'center',
    },
    error: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.xs,
      color: colors.error,
      marginTop: spacing.sm,
    },
  });
