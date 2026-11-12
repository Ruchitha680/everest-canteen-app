import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import type { SegmentedToggleStyleOverrides } from '../../../../components/SegmentedToggle/SegmentedToggle';

interface ResponsiveOptions {
  compact: boolean;
}

export function createOrdersSegmentOverrides(
  theme: Theme,
  { compact }: ResponsiveOptions,
): SegmentedToggleStyleOverrides {
  const { colors, spacing, typography, palette } = theme;
  const inactiveLabelColor =
    colors.textSecondary === palette.darkMuted
      ? palette.white
      : colors.textSecondary;
  const innerGap = compact ? spacing.xs / 2 : spacing.xs;

  return {
    track: {
      width: '100%',
      minHeight: compact ? 54 : 64,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.textOnSurface,
      backgroundColor: colors.card,
      padding: compact ? spacing.xs : spacing.sm,
      gap: innerGap,
    },
    segment: {
      minWidth: 0,
      borderRadius: 999,
      paddingHorizontal: compact ? spacing.xs / 2 : spacing.sm,
    },
    segmentActive: {
      backgroundColor: colors.accent,
      borderWidth: 1,
      borderColor: colors.accent,
      borderRadius: 999,
    },
    labelRow: {
      gap: innerGap,
    },
    label: {
      fontFamily: typography.family.semibold,
      fontSize: compact ? typography.size[14] : typography.size.md,
      lineHeight: compact
        ? typography.lineHeight[14]
        : typography.lineHeight[16],
      color: inactiveLabelColor,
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
