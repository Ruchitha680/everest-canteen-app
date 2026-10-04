import { motion } from '../../theme/motion';
import { screenEnterStyle } from './screenEnterStyle';

describe('screenEnterStyle', () => {
  it('starts opaque enough that the page never dims to black', () => {
    expect(screenEnterStyle(0).opacity).toBe(motion.screenEnterMinOpacity);
    expect(screenEnterStyle(0).opacity).toBeGreaterThan(0);
  });

  it('arrives fully visible and settled', () => {
    expect(screenEnterStyle(1).opacity).toBe(1);
    expect(screenEnterStyle(1).transform[0].translateY).toBe(0);
  });

  it('rises by the offset while still arriving', () => {
    expect(screenEnterStyle(0).transform[0].translateY).toBe(
      motion.screenEnterOffset,
    );
    expect(screenEnterStyle(0.5).transform[0].translateY).toBe(
      motion.screenEnterOffset / 2,
    );
  });

  it('stays within the visible range for out-of-range progress', () => {
    expect(screenEnterStyle(-1).opacity).toBe(motion.screenEnterMinOpacity);
    expect(screenEnterStyle(2).opacity).toBe(1);
    expect(screenEnterStyle(2).transform[0].translateY).toBe(0);
  });
});