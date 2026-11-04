import { StyleSheet } from 'react-native';
import type { Theme } from '../theme/theme';
import { FORM_MAX_WIDTH } from '../features/auth/utils/layoutConstants';
import { spacing } from '../theme/spacing';

export const createStyles = (theme: Theme, isCompact: boolean) => {
  return StyleSheet.create({
    content: {
      flex: 1,
    },
    contentScroll: {
      alignItems: 'center',
      paddingHorizontal: spacing.l,
      paddingTop: spacing.md,
      paddingBottom: spacing.xxl,
    },
    form: {
      width: '100%',
      maxWidth: FORM_MAX_WIDTH,
    },
    backLink: {
      fontFamily: theme.typography.family.semibold,
      fontSize: theme.typography.size.sm,
      lineHeight: theme.typography.lineHeight[14],
      color: theme.colors.textSecondary,
      marginBottom: spacing.l,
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
      marginBottom: spacing.s,
    },
    subtitle: {
      fontFamily: theme.typography.family.regular,
      fontSize: theme.typography.size[14],
      lineHeight: theme.typography.lineHeight[14],
      color: theme.colors.introMuted,
      textAlign: 'left',
      marginBottom: spacing.l,
    },
    buttonContainer: {
      marginTop: spacing.m,
      paddingTop: 4,
    },
    hints: {
      marginTop: spacing.m,
    },
    hint: {
      fontFamily: theme.typography.family.regular,
      fontSize: theme.typography.size[12],
      lineHeight: theme.typography.lineHeight[12],
      color: theme.colors.textSecondary,
      textAlign: 'center',
      marginTop: spacing.s,
    },
    recheckLink: {
      fontFamily: theme.typography.family.semibold,
      fontSize: theme.typography.size.sm,
      lineHeight: theme.typography.lineHeight[14],
      color: theme.colors.error,
      textAlign: 'center',
      marginTop: spacing.m,
    },
  });
};
