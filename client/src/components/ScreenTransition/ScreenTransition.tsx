import { StyleSheet, View } from 'react-native';

/**
 * Wraps the content of a pushed route.
 *
 * It no longer animates. Android has always been a pass-through here, because
 * the native stack already runs a transition on its own compositor and a second
 * animation would stack on top of it. Web now passes through too: it has no
 * native transition to fall back on, but every full-screen animation tried
 * read as a flicker rather than a transition.
 *
 * The two that were tried, and why they went:
 *
 * - A Reanimated `entering`/`exiting` pair. On Web, `exiting` deep-clones the
 *   screen and hides the original within a single frame
 *   (`handleExitingAnimation`), so two full-screen opacity ramps overlapped.
 * - An opacity-only fade from `screenEnterMinOpacity`. Nothing moved and the
 *   composited colour barely shifted, but animating opacity across the whole
 *   screen still reads as a blink, and it forces the browser to promote a
 *   full-page layer while it runs.
 *
 * Navigation is therefore instant on Web, which is the same behaviour Android
 * already had. The wrapper stays so there is one place to reintroduce motion,
 * and so the pushed routes do not have to change again.
 */
export function ScreenTransition({
  children,
  testID,
}: {
  children: React.ReactNode;
  testID?: string;
}) {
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
