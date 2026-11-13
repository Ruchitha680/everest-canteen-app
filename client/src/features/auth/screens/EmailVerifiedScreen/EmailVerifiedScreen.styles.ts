import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, typography, spacing }: Theme,
  topInset: number = 0,
  bottomInset: number = 0,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
      paddingTop: 64 + topInset,
      paddingBottom: 64 + bottomInset,
      paddingHorizontal: spacing.xl,
    },
    inner: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontFamily: typography.family.display,
      fontSize: typography.size[24],
      lineHeight: typography.lineHeight[24],
      color: colors.textOnSurface,
      textAlign: 'center',
    },
    message: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.textOnSurface,
      opacity: 0.72,
      textAlign: 'center',
      marginTop: spacing.md,
      maxWidth: 480,
    },
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.textOnSurface,
      opacity: 0.72,
    },
  });
