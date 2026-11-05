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
      paddingVertical: spacing.xl,
    },
    card: {
      width: '100%',
      maxWidth: POPUP_MAX_WIDTH,
      maxHeight: '90%',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.card,
      paddingVertical: spacing.lg,
      paddingHorizontal: spacing.lg,
      ...shadow,
    },
    title: {
      marginTop: spacing.md,
      ...typography.textStyles.dialogTitle,
      textAlign: 'center',
    },
    lead: {
      marginTop: spacing.md,
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.heading,
      textAlign: 'center',
    },
    stepsScroll: {
      alignSelf: 'stretch',
      flexShrink: 1,
      marginTop: spacing.md,
    },
    stepsContent: {
      gap: spacing.sm,
    },
    stepRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    stepBullet: {
      width: spacing.sm,
      paddingTop: 2,
      fontFamily: typography.family.regular,
      fontSize: typography.size.lg,
      lineHeight: typography.lineHeight[14],
      color: colors.text,
      textAlign: 'center',
    },
    stepText: {
      flex: 1,
      paddingTop: 2,
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.text,
    },
    primaryButton: {
      marginTop: spacing.lg,
      width: '100%',
      minHeight: 48,
      borderRadius: BUTTON_RADIUS,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    primaryLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.onPrimary,
    },
  });
}
