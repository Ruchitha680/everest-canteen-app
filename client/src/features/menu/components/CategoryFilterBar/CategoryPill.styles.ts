import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      height: 44,
      backgroundColor: colors.chipOffBg,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.statusPill,
      paddingHorizontal: spacing.md,
    },
    pillActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    pillPressed: {
      opacity: 0.8,
    },
    emoji: {
      fontSize: typography.size.sm,
    },
    label: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.chipOffText,
    },
    labelActive: {
      fontFamily: typography.family.semibold,
      color: colors.textOnAccent,
    },
  });
