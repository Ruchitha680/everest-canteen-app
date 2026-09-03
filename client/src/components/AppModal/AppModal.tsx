import { useEffect, useState, useRef } from 'react';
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
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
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
  const panelPressed = useRef(false);

  return (
    <Modal
      transparent
      visible={visible}
      animationType={isDialog ? 'fade' : 'slide'}
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.overlay}
        onPress={() => {
          if (panelPressed.current) {
            panelPressed.current = false;
            return;
          }
          if (closeOnOutsidePress) {
            onClose();
          }
        }}
        testID="bottom-sheet-overlay"
      >
        <View
          testID="bottom-sheet-avoid"
          style={[
            styles.avoid,
            isDialog ? styles.avoidCentered : styles.avoidSheet,
            !isDialog &&
              keyboardHeight > 0 && { paddingBottom: keyboardHeight },
          ]}
        >
          <Pressable
            style={[
              styles.panel,
              isDialog ? styles.dialog : styles.sheet,
              maxWidth !== undefined ? { maxWidth } : null,
              !isDialog && {
                paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
              },
            ]}
            onPressIn={() => {
              panelPressed.current = true;
            }}
            onPress={(event) => {
              event.stopPropagation();
              panelPressed.current = false;
            }}
          >
            {children}
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}
