import { StyleSheet } from 'react-native';
import type { Palette } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

export const createStyles = (palette: Palette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: palette.background,
    },
    header: {
      backgroundColor: palette.primary,
      alignItems: 'center',
      paddingTop: spacing.l * 2 + spacing.m,
      paddingBottom: 50,
      gap: spacing.m,
    },
    brandBadge: {
      width: 64,
      height: 64,
      borderRadius: radius.m,
      backgroundColor: palette.focusE,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandIcon: {
      fontSize: typography.size.xl,
    },
    brandName: {
      fontFamily: typography.family.semibold,
      fontSize: 30,
      color: palette.onPrimary,
    },
    content: {
      flex: 1,
      alignItems: 'center',
      paddingHorizontal: spacing.l,
      paddingTop: 20,
    },
    form: {
      width: '100%',
      maxWidth: 420,
      marginTop: spacing.l + spacing.s,
    },
    backLink: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: palette.textSecondary,
      marginBottom: spacing.l,
    },
    title: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.lg,
      color: palette.textOnSurface,
      marginBottom: spacing.s,
    },
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: 14,
      color: palette.placeholder,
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
      fontFamily: typography.family.regular,
      fontSize: 11,
      lineHeight: 20,
      color: palette.textSecondary,
      textAlign: 'center',
      marginTop: spacing.s,
    },
    recheckLink: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: palette.danger,
      textAlign: 'center',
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
      color: palette.textSecondary,
      textAlign: 'center',
    },
  });
