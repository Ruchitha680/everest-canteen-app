import { useMemo, type ReactNode } from 'react';
import { Platform } from 'react-native';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';

import { motion } from '../../theme/motion';
import { styles } from './ScreenTransition.styles';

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
