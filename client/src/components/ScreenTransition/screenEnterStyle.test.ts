import { motion } from '../../theme/motion';
import { screenEnterStyle } from './screenEnterStyle';

describe('screenEnterStyle', () => {
  it('starts opaque enough that the page never dims to black', () => {
    expect(screenEnterStyle(0).opacity).toBe(motion.screenEnterMinOpacity);
    expect(screenEnterStyle(0).opacity).toBeGreaterThan(0);
  });

  it('arrives fully visible', () => {
    expect(screenEnterStyle(1).opacity).toBe(1);
  });

  it('stays within the visible range for out-of-range progress', () => {
    expect(screenEnterStyle(-1).opacity).toBe(motion.screenEnterMinOpacity);
    expect(screenEnterStyle(2).opacity).toBe(1);
  });

  it('never differs enough from the resting opacity to read as a flash', () => {
    const resting = screenEnterStyle(1).opacity;
    const dimmest = screenEnterStyle(0).opacity;
    const surface = 0xf7;
    const white = 0xff;

    const composited = Math.round(surface * dimmest + white * (1 - dimmest));

    expect(composited).toBeGreaterThanOrEqual(surface);
    expect(resting - dimmest).toBeLessThan(0.2);
  });

  it('carries no transform, which is what exposed a white strip', () => {
    expect(screenEnterStyle(0)).not.toHaveProperty('transform');
  });
});
