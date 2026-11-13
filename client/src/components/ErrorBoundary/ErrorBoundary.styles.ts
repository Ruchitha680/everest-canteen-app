import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      backgroundColor: colors.surface,
    },
    title: {
      fontFamily: typography.family.display,
      fontSize: typography.size[20],
      lineHeight: typography.lineHeight[20],
      color: colors.heading,
      marginBottom: spacing.md,
    },
    messageScroll: {
      maxHeight: 200,
      width: '100%',
    },
    messageContent: {
      flexGrow: 1,
    },
    message: {
      fontFamily: typography.family.regular,
      fontSize: typography.size[14],
      lineHeight: typography.lineHeight[14],
      color: colors.error,
      textAlign: 'center',
    },
    button: {
      marginTop: spacing.lg,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderRadius: radius.button,
      backgroundColor: colors.accent,
    },
    buttonLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size[14],
      lineHeight: typography.lineHeight[14],
      color: colors.textOnAccent,
    },
  });
