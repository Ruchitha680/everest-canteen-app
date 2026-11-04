import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

const POPUP_MAX_WIDTH = 392;
const BUTTON_RADIUS = 16;

export function createStyles(theme: Theme) {
  const { colors, spacing, typography, radius, shadow } = theme;

  return StyleSheet.create({
    overlay: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.overlay,
      paddingHorizontal: spacing.xxl + spacing.sm,
    },
    card: {
      width: '100%',
      maxWidth: POPUP_MAX_WIDTH,
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.card,
      paddingVertical: spacing.xl,
      paddingHorizontal: spacing.xl,
      ...shadow,
    },
    title: {
      marginTop: spacing.lg,
      fontFamily: typography.family.bold,
      fontSize: typography.size.lg,
      lineHeight: typography.lineHeight[20],
      color: colors.heading,
      textAlign: 'center',
    },
    body: {
      marginTop: spacing.sm,
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.textSecondary,
      textAlign: 'center',
    },
    primaryButton: {
      marginTop: spacing.xl,
      width: '100%',
      minHeight: 48,
      borderRadius: BUTTON_RADIUS,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    primaryButtonBusy: {
      opacity: 0.7,
    },
    primaryLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.onPrimary,
    },
    secondaryButton: {
      marginTop: spacing.md,
      width: '100%',
      minHeight: 44,
      borderRadius: BUTTON_RADIUS,
      backgroundColor: colors.borderSoft,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    secondaryLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.heading,
    },
  });
}
