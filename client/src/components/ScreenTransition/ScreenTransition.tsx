import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { motion } from '../../theme/motion';

/**
 * Wraps the content of a pushed route so it arrives with a short cross-fade.
 *
 * Android already gets a native-stack transition, which runs on the platform's
 * own compositor. Web has none: `react-native-screens` ships a `ScreenStack.web`
 * that is a bare `View`, so pushes there swap instantly. Adding a second
 * animation on Android would stack ours on top of the native one, so this is a
 * pass-through there.
 *
 * Only `entering`/`exiting` are used. A `layout` transition would animate the
 * screen's own size changes, which these screens do not want — they grow with
 * their content.
 */
export function ScreenTransition({
  children,
  testID,
}: {
  children: React.ReactNode;
  testID?: string;
}) {
  const animated =
    Platform.OS === 'web' ? (
      <Animated.View
        entering={FadeIn.duration(motion.transition.screen.enter)}
        exiting={FadeOut.duration(motion.transition.screen.exit)}
        style={styles.container}
        testID={testID}
      >
        {children}
      </Animated.View>
    ) : (
      <View style={styles.container} testID={testID}>
        {children}
      </View>
    );

  return animated;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
