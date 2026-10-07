import { useEffect, useRef, useState } from 'react';
import {
  runOnJS,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { motion } from '../../../theme/motion';

export interface ViewCartButtonAnimation {
  mounted: boolean;
  progress: SharedValue<number>;
  opacity: SharedValue<number>;
  heightRef: { current: number };
}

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
      const unmountBar = () => {
        setMounted(false);
      };
      opacity.value = withTiming(
        0,
        { duration: motion.transition.cartBar.exit },
        (finished) => {
          if (finished) {
            runOnJS(unmountBar)();
          }
        },
      );
      progress.value = withSpring(0, motion.spring.fast);
    }
  }, [show, mounted, progress, opacity]);

  return { mounted, progress, opacity, heightRef };
}
