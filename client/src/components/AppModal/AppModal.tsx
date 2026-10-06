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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../theme/ThemeProvider';
import { dimensions } from '../../theme/dimensions';
import { createStyles } from './AppModal.styles';

interface AppModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: number;
  closeOnOutsidePress?: boolean;
}

const SETTLE_DELAY_MS = 300;

export function AppModal({
  visible,
  onClose,
  children,
  maxWidth,
  closeOnOutsidePress = true,
}: AppModalProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const styles = useMemo(() => createStyles(theme, width), [theme, width]);
  const insets = useSafeAreaInsets();
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [avoidHeight, setAvoidHeight] = useState(0);
  const lastKeyboardHeightRef = useRef(0);
  const keyboardActiveRef = useRef(false);
  const avoidLayoutRef = useRef({ y: 0, height: 0 });
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      if (
        keyboardActiveRef.current &&
        lastKeyboardHeightRef.current > 0 &&
        height > 0
      ) {
        recomputeInset(lastKeyboardHeightRef.current);
      }
    },
    [recomputeInset],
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
    if (lastKeyboardHeightRef.current > 0) {
      recomputeInset(lastKeyboardHeightRef.current);
    } else {
      setKeyboardInset(0);
    }
  }, [visible, recomputeInset]);

  const isDialog = Platform.OS === 'web' || width > dimensions.mobileMaxWidth;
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

  return (
    <Modal
      transparent
      visible={visible}
      animationType={isDialog ? 'fade' : 'slide'}
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.overlay}
        onPress={(event) => {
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
          onClose();
        }}
        testID="bottom-sheet-overlay"
      >
        <View
          testID="bottom-sheet-avoid"
          onLayout={handleAvoidLayout}
          style={[
            styles.avoid,
            isDialog ? styles.avoidCentered : styles.avoidSheet,
          ]}
        >
          <View
            testID="bottom-sheet-panel"
            style={[
              styles.panel,
              isDialog ? styles.dialog : styles.sheet,
              maxWidth !== undefined ? { maxWidth } : null,
              !isDialog && {
                paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
              },
              !isDialog &&
                keyboardInset > 0 && {
                  marginBottom: keyboardInset,
                },
              panelMaxHeight !== undefined && { maxHeight: panelMaxHeight },
            ]}
            onLayout={(event) => {
              const { x, y, width, height } = event.nativeEvent.layout;
              panelLayout.current = { x, y, width, height };
            }}
          >
            {children}
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}
