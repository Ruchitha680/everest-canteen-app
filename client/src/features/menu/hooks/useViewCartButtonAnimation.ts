import { useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';

export interface ViewCartButtonAnimation {
  mounted: boolean;
  translateY: Animated.Value;
  opacity: Animated.Value;
  heightRef: { current: number };
}

/**
 * Slides the View Cart button in from below when the cart gains its first item
 * and slides it back out when the cart empties. The button is kept mounted
 * while it animates out so the exit transition is visible, then unmounted
 * (mounted=false). Values are driven on the native driver.
 */
export function useViewCartButtonAnimation(
  show: boolean,
): ViewCartButtonAnimation {
  const [mounted, setMounted] = useState(show);
  const translateY = useRef(new Animated.Value(show ? 0 : 1)).current;
  const opacity = useRef(new Animated.Value(show ? 1 : 0)).current;
  const heightRef = useRef(0);

  useEffect(() => {
    translateY.stopAnimation();
    opacity.stopAnimation();

    if (show) {
      setMounted(true);
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start(() => setMounted(false));
    }
  }, [show, mounted, translateY, opacity]);

  return { mounted, translateY, opacity, heightRef };
}
