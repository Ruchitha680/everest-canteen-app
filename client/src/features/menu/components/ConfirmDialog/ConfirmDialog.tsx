import { Modal, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './ConfirmDialog.styles';

interface ConfirmDialogProps {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  body: string;
}

/**
 * Shared destructive-action confirmation: centered card over a dimmed scrim
 * with the warning icon, heading, body copy and Cancel/Delete actions
 * (Figma delete-item reference). Scrim tap cancels.
 */
export function ConfirmDialog({
  visible,
  onCancel,
  onConfirm,
  title,
  body,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <Modal transparent visible={visible} animationType="fade">
      <Pressable style={styles.overlay} onPress={onCancel}>
        <Pressable
          style={styles.dialog}
          onPress={(event) => event.stopPropagation()}
          testID="confirm-dialog"
        >
          <View style={styles.iconCircle}>
            <Feather
              name="trash-2"
              size={theme.typography.size.lg}
              color={theme.colors.delete}
            />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          <View style={styles.actions}>
            <Pressable
              testID="confirm-delete-cancel"
              accessibilityRole="button"
              accessibilityLabel={strings.menu.cancel}
              style={[styles.button, styles.cancelButton]}
              onPress={onCancel}
            >
              <Text style={styles.cancelLabel}>{strings.menu.cancel}</Text>
            </Pressable>
            <Pressable
              testID="confirm-delete-accept"
              accessibilityRole="button"
              accessibilityLabel={strings.menu.deleteItem}
              style={[styles.button, styles.deleteButton]}
              onPress={onConfirm}
            >
              <Text style={styles.deleteLabel}>{strings.menu.deleteItem}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
