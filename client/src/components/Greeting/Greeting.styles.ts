import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, spacing, typography }: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.m,
    },
    greeting: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.lg,
      color: colors.textOnAccent,
      textAlign: 'center',
    },
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.textOnAccent,
      opacity: 0.72,
      textAlign: 'center',
      marginTop: spacing.s,
    },
  });
