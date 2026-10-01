import { useEffect, useRef, useState } from 'react';
import {
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { motion } from '../../../theme/motion';

export interface ViewCartButtonAnimation {
  /** Keeps the bar in the tree until its exit animation has finished. */
  mounted: boolean;
  /** `0` hidden, `1` resting on screen. Drives the spring. */
  progress: SharedValue<number>;
  /** Same range, but eased, so opacity never overshoots past `1`. */
  opacity: SharedValue<number>;
  heightRef: { current: number };
}

/**
 * The floating View Cart bar moves on a spring so it settles rather than
 * arriving, but fades on a timed curve: opacity overshooting would make the
 * bar flicker, and a spring is the wrong shape for an effect like this.
 */
export function useViewCartButtonAnimation(
  show: boolean,
): ViewCartButtonAnimation {
  const [mounted, setMounted] = useState(show);
  const progress = useSharedValue(show ? 1 : 0);
  const opacity = useSharedValue(show ? 1 : 0);
  const heightRef = useRef(0);

  useEffect(() => {
    if (show) {
      setMounted(true);
      progress.value = withSpring(1, motion.spring.fast);
      opacity.value = withTiming(1, {
        duration: motion.transition.cartBar.enter,
      });
    } else if (mounted) {
      // Unmount on the fade rather than the spring: the spring has no fixed
      // end, so waiting on it would keep the bar in the tree indefinitely.
      opacity.value = withTiming(
        0,
        { duration: motion.transition.cartBar.exit },
        (finished) => {
          if (finished) {
            setMounted(false);
          }
        },
      );
      progress.value = withSpring(0, motion.spring.fast);
    }
  }, [show, mounted, progress, opacity]);

  return { mounted, progress, opacity, heightRef };
}
