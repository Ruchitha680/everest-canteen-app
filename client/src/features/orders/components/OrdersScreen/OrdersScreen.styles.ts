import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, dimensions, spacing, typography, fonts }: Theme,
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
    list: {
      flex: 1,
    },
    bigCard: {
      backgroundColor: colors.card,
      borderRadius: s(30),
      borderWidth: 1,
      borderColor: colors.cardBorderWarm,
      overflow: 'hidden',
    },
    emptyCard: {
      flexGrow: 0,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xxl * 2,
      gap: spacing.md,
    },
    emptyText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.muted,
    },
    emptyCartIcon: {
      opacity: 0.5,
    },
    heading: {
      fontFamily: fonts.extrabold,
      fontSize: 15,
      color: colors.heading,
      marginBottom: spacing.lg,
    },
    pausedMessage: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      textAlign: 'center',
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.delete,
      marginTop: spacing.sm,
    },
    cancelNotice: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      textAlign: 'center',
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
      marginTop: spacing.sm,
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
