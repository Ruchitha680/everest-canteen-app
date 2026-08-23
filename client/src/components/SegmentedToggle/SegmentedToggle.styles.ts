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
    label: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.muted,
    },
    labelActive: {
      fontFamily: typography.family.semibold,
      color: colors.onPrimary,
    },
  });
