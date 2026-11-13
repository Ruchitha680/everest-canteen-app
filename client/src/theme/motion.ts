import { Easing } from 'react-native';

export const duration = {
  short1: 50,
  short2: 100,
  short3: 150,
  short4: 200,
  medium1: 250,
  medium2: 300,
  long1: 450,
} as const;

export const easing = {
  standard: Easing.bezier(0.2, 0, 0, 1),
  standardDecelerate: Easing.bezier(0, 0, 0, 1),
  standardAccelerate: Easing.bezier(0.3, 0, 1, 1),
  emphasizedDecelerate: Easing.bezier(0.2, 0, 0, 1),
  emphasizedAccelerate: Easing.bezier(0.3, 0, 0.8, 0.15),
} as const;

export const spring = {
  fast: { stiffness: 400, damping: 26, mass: 0.9 },
  default: { stiffness: 260, damping: 24, mass: 1 },
  slow: { stiffness: 180, damping: 18, mass: 1 },
  decisive: { stiffness: 320, damping: 36, mass: 1 },
} as const;

export const transition = {
  toast: {
    enter: duration.medium1,
    exit: duration.short4,
  },
  cartBar: {
    enter: duration.medium1,
    exit: duration.short4,
  },
  crossFade: {
    enter: duration.medium2,
    exit: duration.short4,
  },
  screen: {
    enter: duration.medium1,
    exit: duration.medium1,
  },
} as const;

export const cartBarHiddenOffset = 64;

export const motion = {
  duration,
  easing,
  spring,
  transition,
  cartBarHiddenOffset,
} as const;
