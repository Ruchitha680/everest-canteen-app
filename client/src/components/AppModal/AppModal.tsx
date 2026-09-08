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
  /** Panel width cap; defaults to the app-wide sheet width. */
  maxWidth?: number;
  /** Allow tapping the dimmed overlay to close. Defaults to true. */
  closeOnOutsidePress?: boolean;
}

/**
 * Time to wait after the keyboard is shown before recomputing the layout.
 * The Android resize/pan handling needs time to settle; acting too early can
 * base the math on a mid-animation frame.
 */
const SETTLE_DELAY_MS = 300;

/**
 * Shared modal wrapper used by every form/confirmation popup. Under the
 * app-wide mobile breakpoint it presents as a bottom sheet anchored to the
 * bottom edge (rounded top corners, safe-area aware); above it the same
 * content becomes a centered dialog card floating over the dimmed screen.
 *
 * Keyboard handling: the container below the content panel is measured with
 * onLayout so the math never depends on the (unreliable, activity-scoped)
 * `Dimensions` window height. When the keyboard appears we lift the panel so
 * its bottom edge meets the keyboard top. If the OS already resized the modal
 * window (classic `adjustResize`), the container ends there on its own and the
 * computed inset is zero — so we never double-shrink the form.
 */
export function AppModal({
  visible,
  onClose,
  children,
  maxWidth,
  closeOnOutsidePress = true,
}: AppModalProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(theme, width);
  const insets = useSafeAreaInsets();

  // Bottom padding (in dp) we must add under the panel so it ends above the
  // keyboard. Computed from the measured container, so it is legitimately
  // zero whenever the OS already resized the modal window to fit.
  const [keyboardInset, setKeyboardInset] = useState(0);
  // Latest measured height of the keyboard-aware container (dp).
  const [avoidHeight, setAvoidHeight] = useState(0);
  const lastKeyboardHeightRef = useRef(0);
  const keyboardActiveRef = useRef(false);
  // Layout of the keyboard-aware container, measured relative to the overlay.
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
      // The settle timer may fire before the container has resized; as soon
      // as the layout settles, recompute against the fresh measurement.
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

  // Refresh the inset each time the modal opens so a keyboard session left
  // over from the screen behind it is measured against a fresh layout.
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
  // Web always presents as a centered dialog — a narrow browser window
  // still gets the popup, never the mobile bottom sheet.
  const isDialog = Platform.OS === 'web' || width > dimensions.mobileMaxWidth;
  // Layout rect of the content panel, measured relative to the overlay so a
  // tap on the overlay can be judged as inside/outside the panel.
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
          // rnw and native both report the tap relative to the overlay;
          // the panel is measured in the same coordinate space.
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
