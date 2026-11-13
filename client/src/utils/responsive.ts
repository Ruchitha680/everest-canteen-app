import { useWindowDimensions } from 'react-native';

import { spacing } from '../theme/spacing';

export const REFERENCE_WIDTH = 480;

export const MIN_SCALE = 0.8;

export const MAX_SCALE = 1.0;

export function scale(width: number, base: number): number {
  const factor = Math.min(
    MAX_SCALE,
    Math.max(MIN_SCALE, width / REFERENCE_WIDTH),
  );
  return Math.round(base * factor);
}

export function clamp(min: number, value: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export const BREAKPOINTS = {
  narrowPhone: 360,
  shortViewport: 700,
  phone: 600,
  tablet: 900,
} as const;

export function contentGutter(width: number): number {
  if (width < BREAKPOINTS.narrowPhone) {
    return spacing.md;
  }
  if (width < BREAKPOINTS.phone) {
    return spacing.lg;
  }
  return spacing.xl;
}

export interface Responsive {
  width: number;
  height: number;
  scale: (base: number) => number;
  gutter: number;
  isCompact: boolean;
  isPhone: boolean;
  isTablet: boolean;
  isDesktop: boolean;
}

export function useResponsive(): Responsive {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    scale: (base: number) => scale(width, base),
    gutter: contentGutter(width),
    isCompact: width <= BREAKPOINTS.tablet,
    isPhone: width < BREAKPOINTS.phone,
    isTablet: width >= BREAKPOINTS.phone && width <= BREAKPOINTS.tablet,
    isDesktop: width > BREAKPOINTS.tablet,
  };
}
