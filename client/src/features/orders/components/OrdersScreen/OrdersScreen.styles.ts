import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import type { SegmentedToggleStyleOverrides } from '../../../../components/SegmentedToggle/SegmentedToggle';

const TABS_MAX_WIDTH = 560;

interface ResponsiveOptions {
  compact: boolean;
}

export function createOrdersSegmentOverrides(
  {
    colors,
    shadow,
    radius,
    spacing,
    typography,
  }: Pick<Theme, 'colors' | 'shadow' | 'radius' | 'spacing' | 'typography'>,
  { compact }: ResponsiveOptions,
): SegmentedToggleStyleOverrides {
  const innerGap = compact ? spacing.xs / 2 : spacing.xs;

  return {
    track: {
      minHeight: compact ? 44 : 52,
      width: '100%',
      maxWidth: TABS_MAX_WIDTH,
      alignSelf: 'center',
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
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.borderSoft,
      shadowColor: shadow.shadowColor,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 5,
      elevation: 1,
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
      fontFamily: typography.family.bold,
      color: colors.text,
    },
    badge: {
      backgroundColor: colors.pillCream,
      minWidth: compact ? 18 : 20,
      height: compact ? 18 : 20,
      borderRadius: compact ? 9 : 10,
      paddingHorizontal: compact ? 3 : 5,
    },
    badgeActive: {
      backgroundColor: colors.pillCream,
    },
    badgeText: {
      color: colors.orangeValue,
    },
    badgeTextActive: {
      color: colors.orangeValue,
    },
  };
}

export const createStyles = (
  { colors, dimensions, spacing, typography }: Theme,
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
      paddingTop: spacing.xl + 4,
    },
    headerBar: {
      backgroundColor: colors.pageBg,
      paddingBottom: spacing.xxl,
    },
    list: {
      flex: 1,
    },
    pausedMessage: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      textAlign: 'center',
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.delete,
      marginTop: spacing.sm,
    },
    cancelNotice: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      textAlign: 'center',
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
      marginTop: spacing.sm,
    },
  });
