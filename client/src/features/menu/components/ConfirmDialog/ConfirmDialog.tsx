import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { BottomSheet } from '../BottomSheet/BottomSheet';
import { createStyles } from './ConfirmDialog.styles';

interface ConfirmDialogProps {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  body: string;
}

/**
 * Shared destructive-action confirmation rendered inside the same shared
 * bottom-sheet wrapper as Add/Edit Item (Figma delete-item reference).
 * Keeps the warning icon, heading, body copy and Cancel/Delete actions.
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
    <BottomSheet visible={visible} onClose={onCancel}>
      <View style={styles.content} testID="confirm-dialog">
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
      </View>
    </BottomSheet>
  );
}
