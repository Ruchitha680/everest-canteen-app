import { useMemo, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import Animated, { FadeInRight, FadeOutRight } from 'react-native-reanimated';

import { useTheme } from '../../theme/ThemeProvider';
import { motion } from '../../theme/motion';
import { createStyles } from './ScreenTransition.styles';

export function ScreenTransition({ children, testID }: ScreenTransitionProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  const { entering, exiting } = useMemo(() => {
    if (Platform.OS !== 'web') {
      return { entering: undefined, exiting: undefined };
    }
    return {
      entering: FadeInRight.duration(motion.transition.screen.enter),
      exiting: FadeOutRight.duration(motion.transition.screen.exit),
    };
  }, []);

  return (
    <View style={styles.screen}>
      <Animated.View
        entering={entering}
        exiting={exiting}
        style={styles.body}
        testID={testID}
      >
        {children}
      </Animated.View>
    </View>
  );
}

interface ScreenTransitionProps {
  children: ReactNode;
  testID?: string;
}
