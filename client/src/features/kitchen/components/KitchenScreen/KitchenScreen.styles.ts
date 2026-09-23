import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, dimensions, radius, spacing, typography, fonts }: Theme,
  _isCompact = false,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  return StyleSheet.create({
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
    bottomBar: {
      marginTop: 'auto',
    },
    list: {
      flex: 1,
    },
    heading: {
      fontFamily: fonts.extrabold,
      fontSize: 15,
      color: colors.heading,
      marginBottom: spacing.lg,
    },
    emptyShell: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorderWarm,
      borderRadius: radius.card,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },
    emptyCard: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: s(160),
    },
    emptyText: {
      fontFamily: fonts.regular,
      fontSize: s(typography.size.md),
      color: colors.muted,
      textAlign: 'center',
    },
    notice: {
      fontFamily: fonts.medium,
      fontSize: s(typography.size.md),
      color: colors.heading,
      textAlign: 'center',
      paddingHorizontal: spacing.xl,
    },
  });
};

export interface SegmentStyleOverrides {
  track?: ViewStyle;
  segment?: ViewStyle;
  segmentActive?: ViewStyle;
  label?: TextStyle;
  labelActive?: TextStyle;
}

/** Mirrors the customer orders tab bar so both screens share one look. */
export function createSegmentOverrides({
  colors,
  shadow,
  fonts,
  radius,
}: Pick<
  Theme,
  'colors' | 'shadow' | 'fonts' | 'radius'
>): SegmentStyleOverrides {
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
      color: colors.inactiveTab,
    },
    labelActive: {
      color: colors.text,
    },
  };
}
