import { Platform, Pressable, Modal, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../theme/ThemeProvider';
import { dimensions } from '../../theme/dimensions';
import { createStyles } from './AppModal.styles';
import {
  dismissOpenDropdowns,
  isPressInsideOpenDropdown,
} from '../AppSelect/dropdownDismiss';

interface AppModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Panel width cap; defaults to the app-wide sheet width. */
  maxWidth?: number;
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
}: AppModalProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Web always presents as a centered dialog — a narrow browser window
  // still gets the popup, never the mobile bottom sheet.
  const isDialog = Platform.OS === 'web' || width > dimensions.mobileMaxWidth;

  return (
    <Modal
      transparent
      visible={visible}
      animationType={isDialog ? 'fade' : 'slide'}
      onRequestClose={onClose}
    >
      <Pressable
        style={[styles.overlay, isDialog && styles.overlayCentered]}
        onPress={() => {
          if (!dismissOpenDropdowns()) {
            onClose();
          }
        }}
        testID="bottom-sheet-overlay"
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
          /* While a dropdown is open, presses on its own UI (trigger or
             option list) pass through so the select's guarded toggle and
             row taps work; every other press is swallowed by dismissal. */
          onStartShouldSetResponderCapture={(event) => {
            const { pageX, pageY } = event.nativeEvent;
            const known =
              typeof pageX === 'number' && typeof pageY === 'number';
            const onDropdown = known && isPressInsideOpenDropdown(pageX, pageY);
            return !onDropdown && dismissOpenDropdowns();
          }}
          onPress={(event) => event.stopPropagation()}
        >
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
