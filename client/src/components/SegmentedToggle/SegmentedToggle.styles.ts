import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    track: {
      flexDirection: 'row',
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.control,
      backgroundColor: colors.card,
      padding: spacing.xs,
    },
    segment: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.sm,
      borderRadius: radius.control,
    },
    segmentActive: {
      backgroundColor: colors.splashBackground,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    label: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.muted,
    },
    labelActive: {
      fontFamily: typography.family.semibold,
      color: colors.onPrimary,
    },
    badge: {
      backgroundColor: colors.pillCream,
      borderRadius: 10,
      minWidth: 18,
      height: 20,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    badgeActive: {
      backgroundColor: colors.pillCream,
    },
    badgeText: {
      fontFamily: typography.family.semibold,
      fontSize: 11,
      lineHeight: 14,
      color: colors.orangeValue,
    },
    badgeTextActive: {
      color: colors.orangeValue,
    },
  });
