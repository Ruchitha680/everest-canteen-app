import { useMemo, type ReactNode } from 'react';
import { Platform } from 'react-native';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';

import { motion } from '../../theme/motion';
import { styles } from './ScreenTransition.styles';

/**
 * react-native-screens performs native-stack push/pop animations in native code,
 * so Android gets them from the navigator for free. Its web build collapses to a
 * plain `View` (StackHost.web.tsx) and the navigator only toggles
 * `display: flex/none`, so Web has no animation at all.
 *
 * Animating the screen itself on Web is therefore the only way to get push/pop
 * there, and gating on `Platform.OS` keeps it from doubling up on Android, where
 * the navigator is already animating.
 */
export function ScreenTransition({ children, testID }: ScreenTransitionProps) {
  const { entering, exiting } = useMemo(() => {
    if (Platform.OS !== 'web') {
      return { entering: undefined, exiting: undefined };
    }
    return {
      entering: SlideInRight.duration(motion.transition.screen.enter).easing(
        motion.easing.standard,
      ),
      exiting: SlideOutRight.duration(motion.transition.screen.exit),
    };
  }, []);

  return (
    <Animated.View
      entering={entering}
      exiting={exiting}
      style={styles.screen}
      testID={testID}
    >
      {children}
    </Animated.View>
  );
}

interface ScreenTransitionProps {
  children: ReactNode;
  testID?: string;
}
