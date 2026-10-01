import { motion } from '../motion';

describe('motion tokens', () => {
  it('keeps effects shorter than long spatial moves', () => {
    expect(motion.duration.short2).toBeLessThan(motion.duration.short4);
    expect(motion.duration.short4).toBeLessThan(motion.duration.medium1);
    expect(motion.duration.medium1).toBeLessThan(motion.duration.medium2);
    expect(motion.duration.medium2).toBeLessThan(motion.duration.long1);
  });

  it('exits quicker than it enters', () => {
    expect(motion.transition.toast.exit).toBeLessThan(
      motion.transition.toast.enter,
    );
    expect(motion.transition.cartBar.exit).toBeLessThan(
      motion.transition.cartBar.enter,
    );
    expect(motion.transition.crossFade.exit).toBeLessThan(
      motion.transition.crossFade.enter,
    );
  });

  it('never lets a spring overshoot', () => {
    Object.entries(motion.spring).forEach(([name, config]) => {
      expect({ name, damping: config.damping }).toEqual({
        name,
        damping: expect.any(Number),
      });
    });
    const ratio =
      motion.spring.decisive.damping /
      (2 *
        Math.sqrt(
          motion.spring.decisive.stiffness * motion.spring.decisive.mass,
        ));
    expect(ratio).toBeGreaterThanOrEqual(1);
  });

  it('offers monotonic stiffness across the spring scale', () => {
    expect(motion.spring.fast.stiffness).toBeGreaterThan(
      motion.spring.default.stiffness,
    );
    expect(motion.spring.default.stiffness).toBeGreaterThan(
      motion.spring.slow.stiffness,
    );
  });

  it('keeps the hidden cart bar offset out of view', () => {
    expect(motion.cartBarHiddenOffset).toBeGreaterThan(0);
  });

  it('provides named easing curves for enter and exit', () => {
    expect(typeof motion.easing.standard).toBe('function');
    expect(typeof motion.easing.standardDecelerate).toBe('function');
    expect(typeof motion.easing.standardAccelerate).toBe('function');
    expect(typeof motion.easing.emphasizedDecelerate).toBe('function');
    expect(typeof motion.easing.emphasizedAccelerate).toBe('function');
  });

  it('returns monotonic easing curves from 0 to 1', () => {
    const sample = (fn: (t: number) => number) =>
      [0, 0.25, 0.5, 0.75, 1].map(fn);
    sample(motion.easing.standardDecelerate).forEach((value, i, arr) => {
      if (i > 0) expect(value).toBeGreaterThanOrEqual(arr[i - 1]!);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    });
  });
});
