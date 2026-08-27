import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  fonts,
  palette,
  radius,
  spacing,
  typography,
}: Theme) =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(0, 0, 0, 0.7)',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
    },
    container: {
      width: '85%',
      maxWidth: 360,
      backgroundColor: palette.white,
      borderRadius: radius.lg,
      padding: spacing.xl,
      alignItems: 'center',
    },
    icon: {
      fontSize: 48,
      marginBottom: spacing.md,
    },
    title: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.lg,
      color: colors.text,
      textAlign: 'center',
      marginBottom: spacing.sm,
    },
    message: {
      fontFamily: fonts.regular,
      fontSize: typography.size.md,
      color: colors.textMuted,
      textAlign: 'center',
      lineHeight: 22,
    },
  });
