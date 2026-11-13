import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export interface BottomTabBarMetrics {
  iconSize: number;
  iconWrapWidth: number;
  iconWrapHeight: number;
  labelSize: number;
}

interface BottomTabBarStyleParams {
  bottomInset: number;
  reducedMotion: boolean;
  metrics: BottomTabBarMetrics;
  gutter: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function createWebTransition(enabled: boolean, durationMs: number): ViewStyle {
  if (Platform.OS !== 'web' || !enabled) {
    return {};
  }

  return {
    transitionProperty: 'background-color, color, transform',
    transitionDuration: `${durationMs}ms`,
    transitionTimingFunction: 'ease-out',
  } as ViewStyle;
}

export function getBottomTabBarMetrics(
  { dimensions, typography }: Theme,
  viewportWidth: number,
): BottomTabBarMetrics {
  const scale = clamp(
    viewportWidth / dimensions.bottomTabBarReferenceWidth,
    dimensions.bottomTabBarMinScale,
    dimensions.bottomTabBarMaxScale,
  );

  return {
    iconSize: Math.min(
      dimensions.bottomTabBarIconSize * scale,
      dimensions.bottomTabBarIconSizeMax,
    ),
    iconWrapWidth: Math.min(
      dimensions.bottomTabBarIconWrapWidth * scale,
      dimensions.bottomTabBarIconWrapWidthMax,
    ),
    iconWrapHeight: Math.min(
      dimensions.bottomTabBarIconWrapHeight * scale,
      dimensions.bottomTabBarIconWrapHeightMax,
    ),
    labelSize: Math.min(typography.size.sm * scale, typography.size[16]),
  };
}

export const createStyles = (
  { colors, radius, spacing, typography, shadow, dimensions, motion }: Theme,
  { bottomInset, reducedMotion, metrics, gutter }: BottomTabBarStyleParams,
) => {
  const transition = createWebTransition(
    !reducedMotion,
    motion.duration.short3,
  );

  return StyleSheet.create({
    bar: {
      flexDirection: 'row',
      backgroundColor: colors.navBg,
      borderTopWidth: dimensions.hairline,
      borderTopColor: colors.navBorder,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm + bottomInset,
      paddingHorizontal: gutter,
      gap: spacing.sm,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      minHeight: dimensions.bottomTabBarMinHeight,
      overflow: 'visible',
      ...shadow,
    },
    tab: {
      flex: 1,
      minHeight: dimensions.bottomTabBarTabMinHeight,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.xs,
      outlineStyle: 'solid',
      outlineWidth: 0,
    },
    tabDisabled: {
      opacity: dimensions.bottomTabBarDisabledOpacity,
    },
    tabPressed: {
      transform: [{ scale: dimensions.bottomTabBarPressedScale }],
    },
    iconWrap: {
      position: 'relative',
      width: metrics.iconWrapWidth,
      height: metrics.iconWrapHeight,
      borderRadius: radius.statusPill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.navIconBg,
      overflow: 'visible',
      ...transition,
    },
    iconWrapActive: {
      backgroundColor: colors.accent,
    },
    label: {
      fontFamily: typography.family.medium,
      fontSize: metrics.labelSize,
      color: colors.muted,
      textAlign: 'center',
      ...transition,
    },
    labelActive: {
      fontFamily: typography.family.bold,
      color: colors.heading,
    },
    labelDisabled: {
      color: colors.muted,
    },
    ordersBadge: {
      position: 'absolute',
      top: dimensions.bottomTabBarBadgeTopOffset,
      right: dimensions.bottomTabBarBadgeRightInset,
      minWidth: dimensions.bottomTabBarBadgeMinSize,
      height: dimensions.bottomTabBarBadgeMinSize,
      paddingHorizontal: spacing.xs,
      borderRadius: radius.statusPill,
      backgroundColor: colors.navBadgeBg,
      boxShadow: [
        {
          offsetX: 0,
          offsetY: 0,
          blurRadius: 0,
          spreadDistance: dimensions.bottomTabBarBadgeRingWidth,
          color: colors.navBadgeRing,
        },
      ],
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      ...transition,
    },
    ordersBadgeText: {
      flexShrink: 0,
      fontFamily: typography.family.bold,
      fontSize: typography.size[12],
      lineHeight: typography.lineHeight[12],
      color: colors.navBadgeText,
      ...transition,
    },
  });
};
