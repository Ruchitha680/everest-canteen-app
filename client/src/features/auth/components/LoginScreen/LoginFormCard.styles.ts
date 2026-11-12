import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { FORM_MAX_WIDTH } from '../../utils/layoutConstants';

export const createStyles = (
  { colors, radius, spacing, typography, dimensions }: Theme,
  isCompact: boolean,
  scales?: (base: number) => number,
) => {
  const s = scales ?? ((base: number) => Math.round(base));
  return StyleSheet.create({
    form: {
      width: '100%',
      maxWidth: FORM_MAX_WIDTH,
      marginTop: spacing.md,
      flex: 1,
    },
    welcomeTitle: {
      fontFamily: typography.family.display,
      color: colors.heading,
      textAlign: 'left',
      fontSize: isCompact ? typography.size[24] : typography.size[28],
      lineHeight: isCompact
        ? typography.lineHeight[24]
        : typography.lineHeight[28],
    },
    welcomeSubtitle: {
      fontFamily: typography.family.regular,
      color: colors.textSecondary,
      textAlign: 'left',
      marginTop: spacing.sm,
      marginBottom: spacing.xl,
      fontSize: typography.size[14],
      lineHeight: typography.lineHeight[14],
    },
    sessionNotice: {
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.md,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radius.field,
      backgroundColor: colors.badgeTint,
    },
    sessionNoticeText: {
      color: colors.accent,
      textAlign: 'center',
      fontSize: typography.size.sm,
    },
    registerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      marginTop: 'auto',
    },
    forgotRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    registerPrompt: {
      color: colors.textSecondary,
      fontSize: typography.size.sm,
    },
    registerAction: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.heading,
      textDecorationLine: 'underline',
    },
    submit: {
      minHeight: s(dimensions.authButtonHeight),
      borderRadius: radius.formControl,
      backgroundColor: colors.authButton,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.lg,
    },
    submitDisabled: {
      opacity: 0.7,
    },
    submitLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.authButtonText,
    },
  });
};
