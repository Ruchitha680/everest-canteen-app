import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';
import type { SegmentedToggleStyleOverrides } from './SegmentedToggle';

/**
 * Themed style overrides for the segment track and labels, shared by every
 * screen that renders a `SegmentedToggle`. Callers pass these through
 * `styleOverrides` so a screen can restyle the control without forking the
 * component.
 */
export function createSegmentOverrides({
  colors,
  shadow,
  fonts,
  radius,
}: Pick<
  Theme,
  'colors' | 'shadow' | 'fonts' | 'radius'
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
      fontFamily: fonts.semibold,
      fontSize: 15,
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
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.sm,
      borderRadius: radius.field,
    },
    segmentActive: {
      backgroundColor: colors.accent,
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
