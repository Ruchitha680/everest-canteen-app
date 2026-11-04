import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = (
  { colors, palette, radius, spacing, typography }: Theme,
  isDark = false,
) =>
  StyleSheet.create({
    pill: {
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: colors.text,
      borderRadius: radius.control,
      paddingVertical: 2,
      paddingHorizontal: spacing.xs,
    },
    pillDisabled: {
      backgroundColor: colors.actionBg,
    },
    step: {
      width: 28,
      height: 26,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionDisabled: {
      opacity: 0.4,
    },
    symbol: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size[16],
      color: isDark ? palette.white : colors.text,
      lineHeight: typography.lineHeight[16],
    },
    incrementSymbol: {
      color: isDark ? palette.white : colors.accent,
    },
    textDisabled: {
      color: colors.disabled,
    },
    count: {
      minWidth: 20,
      textAlign: 'center',
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.text,
    },
  });
