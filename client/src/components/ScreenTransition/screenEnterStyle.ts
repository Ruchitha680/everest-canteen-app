import { motion } from '../../theme/motion';

export interface ScreenEnterStyle {
  opacity: number;
}

/**
 * Opacity only, deliberately. Moving the screen wrapper at all exposes a strip
 * of the page behind it at the top, which reads as a white flash, so the
 * arrival is carried by brightness alone.
 */
export function screenEnterStyle(progress: number): ScreenEnterStyle {
  const clamped = Math.min(Math.max(progress, 0), 1);
  const floor = motion.screenEnterMinOpacity;

  return {
    opacity: floor + (1 - floor) * clamped,
  };
}
