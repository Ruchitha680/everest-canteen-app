import { useWindowDimensions } from 'react-native';

/**
 * Reference design width the fixed pixel values in this app were tuned
 * against. Between a phone and a tablet: a 390px phone scales down slightly
 * (cards were authored a touch large), a 768px tablet scales up a little,
 * and larger screens clamp.
 */
export const REFERENCE_WIDTH = 480;

/** Minimum scale floor so readable text and tappable targets never get tiny. */
export const MIN_SCALE = 0.8;

/**
 * Maximum scale ceiling. Cap at exactly 1.0 so tablet/desktop layouts (which
 * were already authored at a good size) stay unchanged; only phones shrink.
 * This keeps the mobile fixes from ballooning wider-viewport controls.
 */
export const MAX_SCALE = 1.0;

/**
 * Scale a design-time pixel value down (or up) for the current viewport
 * width. Clamped to [MIN_SCALE, MAX_SCALE] and rounded to whole pixels so
 * sub-pixel blurriness is avoided on dense Android displays.
 */
export function scale(width: number, base: number): number {
  const factor = Math.min(
    MAX_SCALE,
    Math.max(MIN_SCALE, width / REFERENCE_WIDTH),
  );
  return Math.round(base * factor);
}

/** Unify the app's screen-size breakpoints in one place. */
export const BREAKPOINTS = {
  phone: 600,
  tablet: 900,
} as const;

export interface Responsive {
  width: number;
  height: number;
  /** Width-based size scaler for design pixels. */
  scale: (base: number) => number;
  /** Single source of truth for "compact" screens at or under tablet width. */
  isCompact: boolean;
  isPhone: boolean;
  isTablet: boolean;
  isDesktop: boolean;
}

/**
 * Shared responsive hook. Replaces the scattered ad-hoc `isCompact = width <=
 * dimensions.mobileMaxWidth` and the CompleteProfileScreen's private 768
 * threshold with one consistent, width-scaled source of truth.
 */
export function useResponsive(): Responsive {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    scale: (base: number) => scale(width, base),
    isCompact: width <= BREAKPOINTS.tablet,
    isPhone: width < BREAKPOINTS.phone,
    isTablet: width >= BREAKPOINTS.phone && width <= BREAKPOINTS.tablet,
    isDesktop: width > BREAKPOINTS.tablet,
  };
}
