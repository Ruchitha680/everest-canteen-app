import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography }: Theme,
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
      paddingTop: 16,
      paddingBottom: spacing.l + bottomInset,
    },
    form: {
      width: '100%',
      maxWidth: 420,
      alignSelf: 'center',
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
    backLinkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      marginBottom: spacing.l,
      paddingVertical: spacing.xs,
    },
    backLink: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.textSecondary,
    },
    backIcon: {
      marginRight: spacing.xs,
    },
    sentCard: {
      alignItems: 'center',
      gap: spacing.s,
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
