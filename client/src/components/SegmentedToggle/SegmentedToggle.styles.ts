import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';
import type { SegmentedToggleStyleOverrides } from './SegmentedToggle';

export function createSegmentOverrides({
  colors,
  shadow,
  radius,
  typography,
}: Pick<
  Theme,
  'colors' | 'shadow' | 'radius' | 'typography'
>): SegmentedToggleStyleOverrides {
  return {
    track: {
      height: 48,
      borderRadius: radius.field,
      borderWidth: 1,
      borderColor: colors.borderSoft,
      backgroundColor: colors.trackBg,
      padding: 4,
    },
    segment: {
      borderRadius: radius.field,
    },
    segmentActive: {
      backgroundColor: colors.card,
      shadowColor: shadow.shadowColor,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 5,
      elevation: 1,
    },
    label: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size[14],
      color: colors.muted,
    },
    labelActive: {
      color: colors.text,
    },
  };
}

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    track: {
      flexDirection: 'row',
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.field,
      backgroundColor: colors.card,
      padding: spacing.xs,
    },
    segment: {
      flex: 1,
      minWidth: 0,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.sm,
      borderRadius: radius.field,
    },
    segmentActive: {
      backgroundColor: colors.accent,
    },
    labelRow: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 0,
      gap: spacing.xs,
    },
    label: {
      flexShrink: 1,
      minWidth: 0,
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.muted,
    },
    labelActive: {
      fontFamily: typography.family.semibold,
      color: colors.onPrimary,
    },
    badge: {
      flexShrink: 0,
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
      fontSize: typography.size[12],
      lineHeight: typography.lineHeight[12],
      color: colors.orangeValue,
    },
    badgeTextActive: {
      color: colors.orangeValue,
    },
  });
