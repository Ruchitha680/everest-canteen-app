import { Platform, Pressable, Modal, useWindowDimensions } from 'react-native';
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
        onPress={onClose}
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
          /* Swallows taps on the panel body so they never bubble to the
             closing overlay; interactive children handle their own presses. */
          onPress={(event) => event.stopPropagation()}
        >
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
