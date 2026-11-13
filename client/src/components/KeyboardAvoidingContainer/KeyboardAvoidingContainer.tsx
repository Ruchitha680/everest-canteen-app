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

const SETTLE_DELAY_MS = 300;
const RESIZE_TOLERANCE_DP = 24;

export function KeyboardAvoidingContainer({
  style,
  behavior = Platform.OS === 'web'
    ? undefined
    : Platform.OS === 'ios'
      ? 'padding'
      : 'height',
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
        setBottomSpace(0);
        return;
      }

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
