import { StyleSheet } from 'react-native';
import type { Theme } from '../theme/theme';
import { radius, spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface,
    },
    header: {
      backgroundColor: theme.colors.accent,
      alignItems: 'center',
      paddingTop: spacing.l * 2 + spacing.m,
      paddingBottom: 50,
      gap: spacing.m,
    },
    brandBadge: {
      width: 64,
      height: 64,
      borderRadius: radius.m,
      backgroundColor: theme.colors.focusE,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandIcon: {
      fontSize: typography.size.xl,
    },
    brandName: {
      fontFamily: typography.family.semibold,
      fontSize: 30,
      color: theme.colors.textOnAccent,
    },
    content: {
      flex: 1,
    },
    contentScroll: {
      flexGrow: 1,
      alignItems: 'center',
      paddingHorizontal: spacing.l,
      paddingTop: 20,
      paddingBottom: spacing.xxl,
    },
    form: {
      width: '100%',
      maxWidth: 420,
      marginTop: spacing.l + spacing.s,
    },
    backLink: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: theme.colors.textSecondary,
      marginBottom: spacing.l,
    },
    title: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.lg,
      color: theme.colors.textOnSurface,
      marginBottom: spacing.s,
    },
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: 14,
      color: theme.colors.placeholder,
      marginBottom: spacing.l,
    },
    buttonContainer: {
      marginTop: spacing.m,
      paddingTop: 4,
    },
    hints: {
      marginTop: spacing.m,
    },
    linkSentWrap: {
      marginTop: spacing.s,
    },
    linkSentBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      backgroundColor: theme.colors.lightGreen,
      borderColor: theme.colors.greenBorder,
      borderWidth: 1,
      borderRadius: radius.m,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
    linkSentIcon: {
      width: 24,
      height: 24,
      minWidth: 24,
      borderRadius: 12,
      backgroundColor: theme.colors.success,
      alignItems: 'center',
      justifyContent: 'center',
    },
    linkSentText: {
      flexShrink: 1,
      fontFamily: typography.family.regular,
      fontSize: 12,
      lineHeight: 18,
      color: theme.colors.green,
      textAlign: 'center',
    },
    hint: {
      fontFamily: typography.family.regular,
      fontSize: 11,
      lineHeight: 20,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      marginTop: spacing.s,
    },
    recheckLink: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: theme.colors.error,
      textAlign: 'center',
      marginTop: spacing.m,
    },
    alreadyRegisteredActions: {
      marginTop: spacing.m,
    },
    completingWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    completingText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
  });
