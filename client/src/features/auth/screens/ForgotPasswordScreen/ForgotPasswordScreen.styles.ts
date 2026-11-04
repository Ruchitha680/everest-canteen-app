import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { spacing } from '../../../../theme/spacing';

export const createStyles = (
  { colors, radius, typography }: Theme,
  topInset: number = 0,
  bottomInset: number = 0,
) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    content: {
      flexGrow: 1,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.l + topInset,
      paddingBottom: spacing.l + bottomInset,
    },
    form: {
      width: '100%',
      maxWidth: 420,
      alignSelf: 'center',
      marginTop: 'auto',
      marginBottom: 'auto',
    },
    title: {
      fontFamily: typography.family.display,
      fontSize: typography.size[20],
      lineHeight: typography.lineHeight[20],
      color: colors.heading,
      marginBottom: spacing.s,
    },
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.textSecondary,
      marginBottom: spacing.xl,
    },
    buttonContainer: {
      marginTop: spacing.m,
    },
    failure: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.danger,
      marginTop: spacing.m,
      textAlign: 'center',
    },
    backLink: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.accent,
      textAlign: 'center',
      paddingVertical: spacing.s,
      borderRadius: radius.field,
    },
    sentCard: {
      alignItems: 'center',
      gap: spacing.s,
      marginVertical: 'auto',
      width: '100%',
    },
    sentTitle: {
      fontFamily: typography.family.display,
      fontSize: typography.size[20],
      lineHeight: typography.lineHeight[20],
      color: colors.heading,
      textAlign: 'center',
    },
    sentBody: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    iconCircle: {
      width: 64,
      height: 64,
      borderRadius: radius.control,
      backgroundColor: colors.badgeTint,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.s,
    },
    iconGlyph: {
      fontSize: typography.size.xxl,
    },
  });
