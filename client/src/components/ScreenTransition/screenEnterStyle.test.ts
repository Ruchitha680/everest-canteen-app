import { motion } from '../../theme/motion';
import { screenEnterStyle } from './screenEnterStyle';

function translateY(progress: number): number {
  return screenEnterStyle(progress).transform[0]?.translateY ?? NaN;
}

describe('screenEnterStyle', () => {
  it('starts opaque enough that the page never dims to black', () => {
    expect(screenEnterStyle(0).opacity).toBe(motion.screenEnterMinOpacity);
    expect(screenEnterStyle(0).opacity).toBeGreaterThan(0);
  });

  it('arrives fully visible and settled', () => {
    expect(screenEnterStyle(1).opacity).toBe(1);
    expect(translateY(1)).toBe(0);
  });

  it('rises by the offset while still arriving', () => {
    expect(translateY(0)).toBe(motion.screenEnterOffset);
    expect(translateY(0.5)).toBe(motion.screenEnterOffset / 2);
  });

  it('stays within the visible range for out-of-range progress', () => {
    expect(screenEnterStyle(-1).opacity).toBe(motion.screenEnterMinOpacity);
    expect(screenEnterStyle(2).opacity).toBe(1);
    expect(translateY(2)).toBe(0);
  });
});
