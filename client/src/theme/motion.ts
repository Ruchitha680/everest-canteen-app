import { Easing } from 'react-native';

/**
 * Motion tokens, following Material Design 3's system.
 *
 * Two rules drive the shape of this file:
 *
 * 1. `spatial` (position, size) uses springs; `effects` (opacity, colour) uses
 *    easing curves. Springs carry momentum and settle, which is what makes a
 *    moving element feel physical rather than mechanical.
 * 2. Anything that leaves the screen is quicker than the same thing arriving.
 *    An exit has already been read, so it only needs to get out of the way.
 */
export const duration = {
  /** Small presses and value confirmations. */
  short1: 50,
  /** Utility changes on a control already on screen. */
  short2: 100,
  /** Cross-fades and small swaps, e.g. the ADD button becoming a stepper. */
  short4: 200,
  /** Standard enter/exit pair for toasts and small surfaces. */
  medium1: 250,
  /** Content swaps between two unrelated states, e.g. cart and empty state. */
  medium2: 300,
  /** Full-screen transitions. */
  long1: 450,
} as const;

export const easing = {
  /** Symmetric movement that starts and ends on screen. */
  standard: Easing.bezier(0.2, 0, 0, 1),
  /** Entering: starts at peak velocity and comes to a gentle rest. */
  standardDecelerate: Easing.bezier(0, 0, 0, 1),
  /** Leaving: starts at rest and exits at peak velocity. */
  standardAccelerate: Easing.bezier(0.3, 0, 1, 1),
  /** Expressive entering, for transitions that should draw the eye. */
  emphasizedDecelerate: Easing.bezier(0.2, 0, 0, 1),
  /** Expressive leaving. */
  emphasizedAccelerate: Easing.bezier(0.3, 0, 0.8, 0.15),
} as const;

/**
 * Reanimated spring configs. `stiffness` sets how eagerly the value heads for
 * its target and `damping` decides how much it overshoots: `1` never bounces.
 */
export const spring = {
  /** Small controls such as the cart bar and quantity steppers. */
  fast: { stiffness: 400, damping: 26, mass: 0.9 },
  /** Default for anything that moves within a screen. */
  default: { stiffness: 260, damping: 24, mass: 1 },
  /** Large moves where a little bounce reads as responsive. */
  slow: { stiffness: 180, damping: 18, mass: 1 },
  /** Critical damping, for motion that must arrive without wobbling.
   * Damping ratio is damping / (2 * sqrt(stiffness * mass)), so this equals 1. */
  decisive: { stiffness: 320, damping: 36, mass: 1 },
} as const;

/** Entrance, hold and exit lengths for the same surface. */
export const transition = {
  toast: {
    enter: duration.medium1,
    exit: duration.short4,
  },
  cartBar: {
    enter: duration.medium1,
    exit: duration.short4,
  },
  /** Unrelated content swapping places, e.g. cart emptied. */
  crossFade: {
    enter: duration.medium2,
    exit: duration.short4,
  },
  /** Arriving screens. There is no exit on purpose: the outgoing screen is
   * unmounted outright, because fading it out makes the page flicker. */
  screen: {
    enter: duration.short4,
  },
} as const;

/** How far the floating cart bar travels while hidden, in px. */
export const cartBarHiddenOffset = 64;

/** Opacity an arriving screen starts from. It never reaches 0, so a
 * full-screen fade does not slam the page from lit to unlit. */
export const screenEnterMinOpacity = 0.85;

/** How far an arriving screen rises as it fades in, in px. */
export const screenEnterOffset = 8;

/** Grouped form, so components read `theme.motion.spring.fast` rather than
 * importing four separate symbols. */
export const motion = {
  duration,
  easing,
  spring,
  transition,
  cartBarHiddenOffset,
  screenEnterMinOpacity,
  screenEnterOffset,
} as const;

export type DurationToken = keyof typeof duration;
export type SpringToken = keyof typeof spring;
export type EasingToken = keyof typeof easing;
