import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

const POPUP_MAX_WIDTH = 392;
const BUTTON_RADIUS = 16;
const STEP_NUMBER_SIZE = 24;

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
      paddingVertical: spacing.xl,
      paddingHorizontal: spacing.xl,
      ...shadow,
    },
    title: {
      marginTop: spacing.lg,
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
      marginTop: spacing.lg,
    },
    stepsContent: {
      gap: spacing.md,
    },
    stepRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
    },
    stepNumber: {
      width: STEP_NUMBER_SIZE,
      height: STEP_NUMBER_SIZE,
      borderRadius: STEP_NUMBER_SIZE / 2,
      backgroundColor: colors.actionBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1,
    },
    stepNumberText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.xs,
      lineHeight: typography.lineHeight[12],
      color: colors.heading,
    },
    stepText: {
      flex: 1,
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.text,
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
    primaryLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.onPrimary,
    },
  });
}
