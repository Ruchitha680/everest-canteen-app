import { useEffect, useRef, type ReactNode } from 'react';
import { type LayoutChangeEvent, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '../../../../theme/motion';

const COLLAPSE_MS = motion.duration.short4;
const DROP_AFTER_COLLAPSE_MS = COLLAPSE_MS + 50;
const COLLAPSE_EASING = Easing.bezier(0.3, 0, 1, 1);

interface CartRowShellProps {
  removing: boolean;
  onCollapsed: () => void;
  children: ReactNode;
}

export function CartRowShell({
  removing,
  onCollapsed,
  children,
}: CartRowShellProps) {
  const height = useSharedValue<number | null>(null);
  const opacity = useSharedValue(1);
  const measuredHeightRef = useRef<number | null>(null);
  const startedRef = useRef(false);
  const onCollapsedRef = useRef(onCollapsed);
  onCollapsedRef.current = onCollapsed;

  const startCollapse = () => {
    const measured = measuredHeightRef.current;
    if (startedRef.current || measured === null) {
      return;
    }
    startedRef.current = true;
    height.value = measured;
    height.value = withTiming(0, {
      duration: COLLAPSE_MS,
      easing: COLLAPSE_EASING,
    });
    opacity.value = withTiming(0, {
      duration: COLLAPSE_MS,
      easing: COLLAPSE_EASING,
    });
  };

  const handleLayout = (event: LayoutChangeEvent) => {
    measuredHeightRef.current = event.nativeEvent.layout.height;
    if (removing) {
      startCollapse();
    }
  };

  useEffect(() => {
    if (!removing) {
      startedRef.current = false;
      height.value = null;
      opacity.value = 1;
      return;
    }
    startCollapse();
    const drop = setTimeout(() => {
      onCollapsedRef.current();
    }, DROP_AFTER_COLLAPSE_MS);
    return () => clearTimeout(drop);
  }, [removing]);

  const animatedStyle = useAnimatedStyle(() => ({
    height: height.value === null ? undefined : height.value,
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      pointerEvents={removing ? 'none' : undefined}
      onLayout={handleLayout}
      style={[styles.frame, animatedStyle]}
    >
      <Animated.View
        entering={FadeIn.duration(motion.transition.crossFade.enter)}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
  },
});
