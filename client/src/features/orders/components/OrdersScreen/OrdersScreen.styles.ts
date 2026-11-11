import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import type { SegmentedToggleStyleOverrides } from '../../../../components/SegmentedToggle/SegmentedToggle';

interface ResponsiveOptions {
  compact: boolean;
}

export function createOrdersSegmentOverrides(
  {
    colors,
    radius,
    spacing,
    typography,
  }: Pick<Theme, 'colors' | 'radius' | 'spacing' | 'typography'>,
  { compact }: ResponsiveOptions,
): SegmentedToggleStyleOverrides {
  const innerGap = compact ? spacing.xs / 2 : spacing.xs;

  return {
    track: {
      width: '100%',
      minHeight: compact ? 44 : 52,
      borderRadius: radius.field,
      borderWidth: 1,
      borderColor: colors.borderSoft,
      backgroundColor: colors.trackBg,
      padding: innerGap,
      gap: innerGap,
    },
    segment: {
      minWidth: 0,
      borderRadius: radius.field,
      paddingHorizontal: compact ? spacing.xs / 2 : spacing.sm,
    },
    segmentActive: {
      backgroundColor: colors.accent,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    labelRow: {
      gap: innerGap,
    },
    label: {
      fontFamily: typography.family.semibold,
      fontSize: compact ? typography.size[12] : typography.size.sm,
      lineHeight: compact
        ? typography.lineHeight[12]
        : typography.lineHeight[14],
      color: colors.textSecondary,
    },
    labelActive: {
      fontFamily: typography.family.semibold,
      color: colors.onPrimary,
    },
    badge: {
      backgroundColor: colors.pillCream,
      minWidth: compact ? 18 : 20,
      height: compact ? 18 : 20,
      borderRadius: compact ? 9 : 10,
      paddingHorizontal: compact ? 3 : 5,
    },
    badgeActive: {
      backgroundColor: colors.textOnAccent,
    },
    badgeText: {
      color: colors.orangeValue,
    },
    badgeTextActive: {
      color: colors.onPrimary,
    },
  };
}

export const createStyles = (
  { colors, dimensions, spacing }: Theme,
  { compact }: ResponsiveOptions,
) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.pageBg,
    },
    body: {
      flex: 1,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: compact ? spacing.lg : spacing.xl,
      paddingTop: 0,
    },
    headerBar: {
      backgroundColor: colors.pageBg,
      gap: spacing.md,
      paddingBottom: spacing.xxl,
    },
    list: {
      flex: 1,
    },
  });
