import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  fonts,
}: Theme) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-end',
      gap: spacing.xs,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.statusPill,
      paddingVertical: spacing.xs + 2,
      paddingHorizontal: spacing.sm,
    },
    pillDisabled: {
      backgroundColor: colors.actionBg,
    },
    step: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.xs + 2,
    },
    actionDisabled: {
      opacity: 0.4,
    },
    symbol: {
      fontFamily: fonts.bold,
      fontSize: typography.size.md + 2,
      color: colors.accent,
      lineHeight: typography.size.lg,
    },
    textDisabled: {
      color: colors.disabled,
    },
    count: {
      minWidth: 20,
      textAlign: 'center',
      fontFamily: fonts.bold,
      fontSize: typography.size.sm + 2,
      color: colors.accent,
    },
  });
