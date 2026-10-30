import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-end',
      gap: spacing.xs,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.statusPill,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
    },
    pillDisabled: {
      backgroundColor: colors.actionBg,
    },
    step: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xs - 1,
      paddingHorizontal: spacing.xs + 1,
    },
    actionDisabled: {
      opacity: 0.4,
    },
    symbol: {
      fontFamily: typography.family.bold,
      fontSize: typography.size[16],
      color: colors.accent,
      lineHeight: typography.lineHeight[16],
    },
    textDisabled: {
      color: colors.disabled,
    },
    count: {
      minWidth: 17,
      textAlign: 'center',
      fontFamily: typography.family.bold,
      fontSize: typography.size.sm,
      color: colors.accent,
    },
  });
