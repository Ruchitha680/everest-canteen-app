import { Pressable } from 'react-native';
import { Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './BottomSheet.styles';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Optional sheet cap; defaults to the app-wide sheet width. */
  maxWidth?: number;
}

/**
 * Shared bottom-sheet container: dimmed scrim over the whole screen with the
 * sheet anchored to the bottom edge — rounded top corners only, safe-area
 * aware. Horizontally centered at a fixed max width on wide screens.
 */
export function BottomSheet({
  visible,
  onClose,
  children,
  maxWidth,
}: BottomSheetProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        style={[styles.overlay, { paddingTop: insets.top }]}
        onPress={onClose}
        testID="bottom-sheet-overlay"
      >
        <Pressable
          style={[
            styles.sheet,
            maxWidth !== undefined ? { maxWidth } : null,
            { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) },
          ]}
          onPress={(event) => event.stopPropagation()}
        >
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
