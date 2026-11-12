import { StyleSheet } from 'react-native';
import type { Theme } from '../theme/theme';
import { FORM_MAX_WIDTH } from '../features/auth/utils/layoutConstants';

export const createStyles = (theme: Theme, isCompact: boolean) => {
  return StyleSheet.create({
    content: {
      flex: 1,
    },
    contentScroll: {
      flexGrow: 1,
      alignItems: 'center',
      paddingHorizontal: theme.spacing.xl,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.md,
    },
    form: {
      width: '100%',
      maxWidth: FORM_MAX_WIDTH,
    },
    title: {
      fontFamily: theme.typography.family.display,
      fontSize: isCompact
        ? theme.typography.size[24]
        : theme.typography.size[28],
      lineHeight: isCompact
        ? theme.typography.lineHeight[24]
        : theme.typography.lineHeight[28],
      color: theme.colors.introTitle,
      textAlign: 'left',
      marginBottom: theme.spacing.xs,
    },
    subtitle: {
      fontFamily: theme.typography.family.regular,
      fontSize: theme.typography.size[14],
      lineHeight: theme.typography.lineHeight[14],
      color: theme.colors.textSecondary,
      textAlign: 'left',
      marginBottom: theme.spacing.xl,
    },
    buttonContainer: {
      marginTop: theme.spacing.lg,
    },
    hints: {
      marginTop: theme.spacing.lg,
    },
    hint: {
      fontFamily: theme.typography.family.regular,
      fontSize: theme.typography.size[12],
      lineHeight: theme.typography.lineHeight[12],
      color: theme.colors.textSecondary,
      textAlign: 'center',
      marginTop: theme.spacing.sm,
    },
    emailHint: {
      fontFamily: theme.typography.family.regular,
      fontSize: theme.typography.size[12],
      lineHeight: theme.typography.lineHeight[12],
      color: theme.colors.textSecondary,
      marginTop: theme.spacing.sm,
    },
    termsHint: {
      fontFamily: theme.typography.family.medium,
      fontSize: theme.typography.size[12],
      lineHeight: theme.typography.lineHeight[12],
      color: theme.colors.textSecondary,
      textAlign: 'center',
      paddingHorizontal: theme.spacing.xl,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.md,
    },
    recheckLink: {
      fontFamily: theme.typography.family.semibold,
      fontSize: theme.typography.size.sm,
      lineHeight: theme.typography.lineHeight[14],
      color: theme.colors.error,
      textAlign: 'center',
      marginTop: theme.spacing.lg,
    },
  });
};
