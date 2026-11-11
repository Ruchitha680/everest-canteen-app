import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Keyboard,
  Platform,
  Pressable,
  Modal,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type GestureResponderEvent,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../theme/ThemeProvider';
import { dimensions } from '../../theme/dimensions';
import { motion } from '../../theme/motion';
import { createStyles, resolveDialogMaxWidth } from './AppModal.styles';

interface AppModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: number;
  dialogPaddingVertical?: number;
  dialogRadius?: number;
  closeOnOutsidePress?: boolean;
  presentation?: 'auto' | 'dialog';
}

const SETTLE_DELAY_MS = 300;

export function AppModal({
  visible,
  onClose,
  children,
  maxWidth,
  dialogPaddingVertical,
  dialogRadius,
  closeOnOutsidePress = true,
  presentation = 'auto',
}: AppModalProps) {
  const theme = useTheme();
  const isAndroid = Platform.OS === 'android';
  const { width } = useWindowDimensions();
  const styles = useMemo(
    () => createStyles(theme, width, dialogPaddingVertical, dialogRadius),
    [theme, width, dialogPaddingVertical, dialogRadius],
  );
  const insets = useSafeAreaInsets();
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [avoidHeight, setAvoidHeight] = useState(0);
  const [closing, setClosing] = useState(false);
  const [sheetReady, setSheetReady] = useState(!isAndroid);
  const lastKeyboardHeightRef = useRef(0);
  const keyboardActiveRef = useRef(false);
  const avoidLayoutRef = useRef({ y: 0, height: 0 });
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recomputeInset = useCallback((keyboardHeight: number) => {
    if (keyboardHeight <= 0) {
      setKeyboardInset(0);
      return;
    }
    const keyboardTop = Dimensions.get('screen').height - keyboardHeight;
    const { y, height } = avoidLayoutRef.current;
    const avoidBottom = height > 0 ? y + height : 0;
    lastKeyboardHeightRef.current = keyboardHeight;
    setKeyboardInset(Math.max(0, avoidBottom - keyboardTop));
  }, []);

  const handleAvoidLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { y, height } = event.nativeEvent.layout;
      avoidLayoutRef.current = { y, height };
      setAvoidHeight(height);
      if (isAndroid && height >= Dimensions.get('screen').height - 1) {
        setSheetReady(true);
      }
      if (
        keyboardActiveRef.current &&
        lastKeyboardHeightRef.current > 0 &&
        height > 0
      ) {
        recomputeInset(lastKeyboardHeightRef.current);
      }
    },
    [recomputeInset, isAndroid],
  );
  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      const height = event.endCoordinates?.height ?? 0;
      lastKeyboardHeightRef.current = height;
      keyboardActiveRef.current = true;
      settleTimerRef.current = setTimeout(
        () => recomputeInset(height),
        SETTLE_DELAY_MS,
      );
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      lastKeyboardHeightRef.current = 0;
      keyboardActiveRef.current = false;
      setKeyboardInset(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
      }
    };
  }, [recomputeInset]);

  const prevVisibleRef = useRef(false);
  useEffect(() => {
    const openedNow = visible && !prevVisibleRef.current;
    prevVisibleRef.current = visible;
    if (!openedNow || Platform.OS === 'web') {
      return;
    }
    const readyTimer = isAndroid
      ? setTimeout(() => setSheetReady(true), SETTLE_DELAY_MS)
      : null;
    if (!isAndroid) {
      setSheetReady(true);
    }
    if (lastKeyboardHeightRef.current > 0) {
      recomputeInset(lastKeyboardHeightRef.current);
    } else {
      setKeyboardInset(0);
    }
    return () => {
      if (readyTimer) {
        clearTimeout(readyTimer);
      }
    };
  }, [visible, recomputeInset, isAndroid]);

  useEffect(() => {
    if (!visible) {
      setSheetReady(!isAndroid);
    }
  }, [visible, isAndroid]);

  const isDialog =
    presentation === 'dialog' ||
    Platform.OS === 'web' ||
    width > dimensions.mobileMaxWidth;
  const panelLayout = useRef({ x: 0, y: 0, width: 0, height: 0 });

  const panelMaxHeight = useMemo(() => {
    if (keyboardInset <= 0 || avoidHeight <= 0) {
      return undefined;
    }
    const bottomInset = isDialog
      ? insets.bottom
      : Math.max(insets.bottom, theme.spacing.lg);
    return avoidHeight - keyboardInset - bottomInset;
  }, [keyboardInset, avoidHeight, insets.bottom, isDialog, theme.spacing.lg]);

  const handlePanelLayout = useCallback((event: LayoutChangeEvent) => {
    const { x, y, width, height } = event.nativeEvent.layout;
    panelLayout.current = { x, y, width, height };
  }, []);

  const requestClose = useCallback(() => {
    if (!visible || closing) {
      return;
    }
    setClosing(true);
    closingTimerRef.current = setTimeout(() => {
      closingTimerRef.current = null;
      onClose();
    }, motion.transition.screen.exit);
  }, [visible, closing, onClose]);

  const handleOverlayPress = useCallback(
    (event: GestureResponderEvent) => {
      if (!closeOnOutsidePress) {
        return;
      }
      const { locationX, locationY } = event?.nativeEvent ?? {};
      if (typeof locationX === 'number' && typeof locationY === 'number') {
        const { x, y, width, height } = panelLayout.current;
        const insidePanel =
          locationX >= x &&
          locationX <= x + width &&
          locationY >= y &&
          locationY <= y + height;
        if (insidePanel) {
          return;
        }
      }
      requestClose();
    },
    [closeOnOutsidePress, requestClose],
  );

  useEffect(() => {
    if (!visible && closing) {
      setClosing(false);
    }
  }, [visible, closing]);

  useEffect(
    () => () => {
      if (closingTimerRef.current) {
        clearTimeout(closingTimerRef.current);
      }
    },
    [],
  );

  const resolvedMaxWidth = isDialog
    ? resolveDialogMaxWidth(theme, width, maxWidth)
    : maxWidth;

  const panelStyle = [
    styles.panel,
    isDialog ? styles.dialog : styles.sheet,
    resolvedMaxWidth !== undefined ? { maxWidth: resolvedMaxWidth } : null,
    !isDialog && {
      paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
    },
    !isDialog &&
      keyboardInset > 0 && {
        marginBottom: keyboardInset,
      },
    panelMaxHeight !== undefined && { maxHeight: panelMaxHeight },
  ];

  const dialogContent = (
    <Pressable
      style={styles.overlay}
      onPress={handleOverlayPress}
      testID="bottom-sheet-overlay"
    >
      <View
        testID="bottom-sheet-avoid"
        onLayout={handleAvoidLayout}
        style={[styles.avoid, styles.avoidCentered]}
      >
        <View
          testID="bottom-sheet-panel"
          style={panelStyle}
          onLayout={handlePanelLayout}
        >
          {children}
        </View>
      </View>
    </Pressable>
  );

  const sheetContent = (
    <Animated.View
      entering={FadeIn.duration(motion.transition.screen.enter)}
      exiting={FadeOut.duration(motion.transition.screen.exit)}
      style={styles.overlay}
    >
      <Pressable
        style={styles.overlayTouch}
        onPress={handleOverlayPress}
        testID="bottom-sheet-overlay"
      >
        <View
          testID="bottom-sheet-avoid"
          onLayout={handleAvoidLayout}
          style={[styles.avoid, styles.avoidSheet]}
        >
          {sheetReady ? (
            <Animated.View
              entering={SlideInDown.duration(motion.transition.screen.enter)}
              exiting={SlideOutDown.duration(motion.transition.screen.exit)}
              style={styles.sheetSlide}
              testID="bottom-sheet-slide"
            >
              <View
                testID="bottom-sheet-panel"
                style={panelStyle}
                onLayout={handlePanelLayout}
              >
                {children}
              </View>
            </Animated.View>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );

  return (
    <Modal
      transparent
      visible={visible}
      animationType={isDialog ? 'fade' : 'none'}
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'}
      onRequestClose={requestClose}
    >
      {visible && !closing ? (isDialog ? dialogContent : sheetContent) : null}
    </Modal>
  );
}
