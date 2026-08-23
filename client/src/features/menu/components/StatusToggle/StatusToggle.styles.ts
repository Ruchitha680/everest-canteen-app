import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: radius.statusPill,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      gap: spacing.sm,
    },
    openPill: {
      backgroundColor: colors.lightGreen,
    },
    pausedPill: {
      backgroundColor: colors.lightDelete,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    openDot: {
      backgroundColor: colors.green,
    },
    pausedDot: {
      backgroundColor: colors.delete,
    },
    label: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
    },
    openLabel: {
      color: colors.green,
    },
    pausedLabel: {
      color: colors.delete,
    },
    savingPill: {
      opacity: 0.6,
    },
  });
