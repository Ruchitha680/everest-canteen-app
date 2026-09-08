import { useEffect, useState, useRef, useMemo } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  Modal,
  useWindowDimensions,
  View,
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
 * Shared modal wrapper used by every form/confirmation popup. Under the
 * app-wide mobile breakpoint it presents as a bottom sheet anchored to the
 * bottom edge (rounded top corners, safe-area aware); above it the same
 * content becomes a centered dialog card floating over the dimmed screen.
 */
export function AppModal({
  visible,
  onClose,
  children,
  maxWidth,
  closeOnOutsidePress = true,
}: AppModalProps) {
  const theme = useTheme();
  const { height: windowHeight, width } = useWindowDimensions();
  const styles = createStyles(theme, width);
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);
  // Web always presents as a centered dialog — a narrow browser window
  // still gets the popup, never the mobile bottom sheet.
  const isDialog = Platform.OS === 'web' || width > dimensions.mobileMaxWidth;
  // Layout rect of the content panel, measured relative to the overlay so a
  // tap on the overlay can be judged as inside/outside the panel.
  const panelLayout = useRef({ x: 0, y: 0, width: 0, height: 0 });

  const panelMaxHeight = useMemo(() => {
    if (keyboardHeight <= 0) {
      return undefined;
    }
    const bottomInset = isDialog
      ? insets.bottom
      : Math.max(insets.bottom, theme.spacing.lg);
    return windowHeight - keyboardHeight - insets.top - bottomInset;
  }, [
    keyboardHeight,
    windowHeight,
    insets.top,
    insets.bottom,
    isDialog,
    theme.spacing.lg,
  ]);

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
