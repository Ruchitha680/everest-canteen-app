import { StyleSheet } from 'react-native';
import { radius } from '../../theme/radius';
import type { Theme } from '../../theme/theme';

const LOGO_DISPLAY = {
  width: 220,
  height: 220,
} as const;

export const createStyles = (
  { colors, spacing, typography }: Theme,
  topInset: number = 0,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.loadingBackground,
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: topInset,
    },
    logo: {
      width: LOGO_DISPLAY.width,
      height: LOGO_DISPLAY.height,
      marginBottom: spacing.xxl,
    },
    title: typography.textStyles.appTitle,
    tagline: typography.textStyles.appTagline,
    restoreError: {
      alignItems: 'center',
      marginTop: spacing.xl,
      paddingHorizontal: spacing.xl,
    },
    restoreTitle: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.lg,
      color: colors.textOnAccent,
      textAlign: 'center',
    },
    restoreMessage: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.textOnAccent,
      marginTop: spacing.sm,
      textAlign: 'center',
    },
    retryButton: {
      marginTop: spacing.lg,
      borderWidth: 1.5,
      borderColor: colors.textOnAccent,
      borderRadius: radius.control,
      paddingVertical: spacing.sm + spacing.xs,
      paddingHorizontal: spacing.xl,
    },
    retryLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.textOnAccent,
    },
  });
