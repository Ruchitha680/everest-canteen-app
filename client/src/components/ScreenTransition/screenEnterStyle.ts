import { motion } from '../../theme/motion';

export interface ScreenEnterStyle {
  opacity: number;
  transform: { translateY: number }[];
}

export function screenEnterStyle(progress: number): ScreenEnterStyle {
  const clamped = Math.min(Math.max(progress, 0), 1);
  const floor = motion.screenEnterMinOpacity;

  return {
    opacity: floor + (1 - floor) * clamped,
    transform: [{ translateY: (1 - clamped) * motion.screenEnterOffset }],
  };
}
