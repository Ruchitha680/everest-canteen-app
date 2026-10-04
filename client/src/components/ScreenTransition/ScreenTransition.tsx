import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '../../theme/motion';
import { screenEnterStyle } from './screenEnterStyle';

/**
 * Wraps the content of a pushed route so it arrives with a short fade.
 *
 * Android already gets a native-stack transition, which runs on the platform's
 * own compositor, so this is a pass-through there: a second animation would
 * stack on top of the native one.
 *
 * Web has no native transition at all, because `react-native-screens` ships a
 * `ScreenStack.web` that is a bare `View`. It only fades the arriving screen
 * in, deliberately, with no matching fade for the outgoing one. Reanimated's
 * Web `exiting` deep-clones the screen and hides the original in a single
 * frame (`handleExitingAnimation`), and two overlapping full-screen opacity
 * ramps read as a flicker rather than a transition.
 *
 * The fade starts at `screenEnterMinOpacity` instead of 0, so the page never
 * dims all the way down and then back up. Nothing moves: an earlier version
 * also lifted the screen by a few pixels, which uncovered a strip of the page
 * behind it and read as a white flash at the top. Driving a shared value also
 * keeps this off Reanimated's layout-animation path entirely, which is where
 * the flicker comes from.
 */
function WebScreen({
  children,
  testID,
}: {
  children: React.ReactNode;
  testID?: string;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, {
      duration: motion.transition.screen.enter,
    });
  }, [progress, progress.value]);

  const style = useAnimatedStyle(() => screenEnterStyle(progress.value));

  return (
    <Animated.View style={[styles.container, style]} testID={testID}>
      {children}
    </Animated.View>
  );
}

export function ScreenTransition({
  children,
  testID,
}: {
  children: React.ReactNode;
  testID?: string;
}) {
  if (Platform.OS === 'web') {
    return <WebScreen testID={testID}>{children}</WebScreen>;
  }

  return (
    <View style={styles.container} testID={testID}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
