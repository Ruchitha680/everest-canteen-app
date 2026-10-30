import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import type { SegmentedToggleStyleOverrides } from '../../../../components/SegmentedToggle/SegmentedToggle';

export function createOrdersSegmentOverrides({
  colors,
  shadow,
  radius,
  spacing,
  typography,
}: Pick<
  Theme,
  'colors' | 'shadow' | 'radius' | 'spacing' | 'typography'
>): SegmentedToggleStyleOverrides {
  return {
    track: {
      height: 52,
      borderRadius: radius.field,
      borderWidth: 1,
      borderColor: colors.borderSoft,
      backgroundColor: colors.trackBg,
      padding: spacing.xs,
      gap: spacing.xs,
    },
    segment: {
      borderRadius: radius.field,
      paddingHorizontal: spacing.sm,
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
    label: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    labelActive: {
      fontFamily: typography.family.bold,
      color: colors.text,
    },
    badge: {
      backgroundColor: colors.pillCream,
      minWidth: 20,
      height: 20,
      paddingHorizontal: 5,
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

export const createStyles = ({
  colors,
  dimensions,
  spacing,
  typography,
}: Theme) =>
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
      paddingHorizontal: spacing.xl,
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
