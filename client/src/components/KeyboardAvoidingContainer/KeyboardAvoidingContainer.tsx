import { type PropsWithChildren, useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';
import type { KeyboardEvent } from 'react-native';

interface KeyboardAvoidingContainerProps extends PropsWithChildren {
  style?: StyleProp<ViewStyle>;
  behavior?: 'height' | 'padding' | 'position';
}

/**
 * Time to wait after the keyboard is shown before recomputing the layout.
 * The native resize/pan handling needs time to settle; acting too early can
 * base the math on a mid-animation frame.
 */
const SETTLE_DELAY_MS = 300;

/**
 * Maximum allowed change (in dp) to the reported window height before we
 * assume the OS resized the window itself.
 *
 * When the OS resizes the window (classic adjustResize devices) the window
 * height shrinks by the keyboard height, the content already ends above the
 * keyboard, and adding our own space would double-shrink the form. When the
 * OS instead pans the window (adjustPan / edge-to-edge 15+) the window height
 * does not change, and we must shrink the container ourselves so its viewport
 * ends above the keyboard.
 */
const RESIZE_TOLERANCE_DP = 24;

/**
 * Keyboard avoidance that works regardless of whether the Android window
 * actually resizes when the IME appears.
 *
 * Some Android builds (edge-to-edge enforced) report an unfitting keyboard
 * frame: their visible display frame stays full-screen even though the soft
 * input is visible, so Native's KeyboardAvoidingView computes a zero overlap
 * and never lifts the form.
 *
 * Instead of trusting a per-screen measurement (which is unreliable while
 * adjacent screens stay mounted and the window is mid-animation), we watch the
 * reported window height:
 *
 * - If the window shrank (adjustResize devices): the OS already resized, so
 *   nothing is applied (zero double-shrink).
 * - If the window kept its height (adjustPan / edge-to-edge devices): we add a
 *   bottom margin equal to the overlap between the window's bottom and the
 *   keyboard's reported top. The scrollable content is then constrained to end
 *   above the keyboard, so the focused field can never drop behind it while
 *   the user scrolls or types.
 *
 * iOS/web keep using the platform KeyboardAvoidingView with the provided
 * behavior so their existing behavior is untouched.
 */
export function KeyboardAvoidingContainer({
  style,
  behavior,
  children,
}: KeyboardAvoidingContainerProps) {
  const [bottomSpace, setBottomSpace] = useState(0);
  const restingWindowHeightRef = useRef<number>(
    Dimensions.get('window').height,
  );

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return undefined;
    }

    let settleTimer: ReturnType<typeof setTimeout> | null = null;

    const computeOverlap = (keyboardHeight: number) => {
      if (keyboardHeight <= 0) {
        return;
      }
      const screenHeight = Dimensions.get('screen').height;
      const windowHeight = Dimensions.get('window').height;
      const keyboardTop = screenHeight - keyboardHeight;

      if (
        Math.abs(windowHeight - restingWindowHeightRef.current) >
        RESIZE_TOLERANCE_DP
      ) {
        // The OS resized the window: it already moved the form above the
        // keyboard. Adding our own margin would double-shrink the content.
        setBottomSpace(0);
        return;
      }

      // The window kept its size (it panned instead): shrink the container so
      // its bottom lands on the keyboard's top edge.
      setBottomSpace(Math.max(0, windowHeight - keyboardTop));
    };

    const onKeyboardDidShow = (event: KeyboardEvent) => {
      settleTimer = setTimeout(
        () => computeOverlap(event.endCoordinates?.height ?? 0),
        SETTLE_DELAY_MS,
      );
    };

    const onKeyboardDidHide = () => {
      if (settleTimer) {
        clearTimeout(settleTimer);
        settleTimer = null;
      }
      setBottomSpace(0);
      restingWindowHeightRef.current = Dimensions.get('window').height;
    };

    const showSubscription = Keyboard.addListener(
      'keyboardDidShow',
      onKeyboardDidShow,
    );
    const hideSubscription = Keyboard.addListener(
      'keyboardDidHide',
      onKeyboardDidHide,
    );
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
      if (settleTimer) {
        clearTimeout(settleTimer);
      }
    };
  }, []);

  if (Platform.OS !== 'android') {
    return (
      <KeyboardAvoidingView style={style} behavior={behavior}>
        {children}
      </KeyboardAvoidingView>
    );
  }

  return (
    <View
      testID="keyboard-avoiding-container"
      style={[style, bottomSpace > 0 ? { marginBottom: bottomSpace } : null]}
    >
      {children}
    </View>
  );
}
