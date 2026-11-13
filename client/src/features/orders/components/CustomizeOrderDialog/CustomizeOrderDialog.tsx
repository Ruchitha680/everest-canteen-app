import { AppText as Text } from '../../../../components/AppText/AppText';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppModal } from '../../../../components/AppModal/AppModal';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './CustomizeOrderDialog.styles';

export const MAX_COOKING_REQUEST_CHARS = 200;

interface CustomizeOrderDialogProps {
  visible: boolean;
  initialValue: string;
  onSave: (request: string) => void;
  onCancel: () => void;
}

export function CustomizeOrderDialog({
  visible,
  initialValue,
  onSave,
  onCancel,
}: CustomizeOrderDialogProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const [text, setText] = useState(initialValue);
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      setText(initialValue);
    }
    wasVisibleRef.current = visible;
  }, [visible, initialValue]);

  return (
    <AppModal
      visible={visible}
      onClose={onCancel}
      maxWidth={theme.dimensions.modalConfirmMaxWidth}
      closeOnOutsidePress={false}
      presentation="dialog"
    >
      <View style={styles.content} testID="customize-order-dialog">
        <Text style={styles.title}>{strings.orders.customizeOrderTitle}</Text>

        <TextInputField
          value={text}
          onChangeText={setText}
          placeholder={strings.orders.customizeOrderPlaceholder}
          multiline
          maxLength={MAX_COOKING_REQUEST_CHARS}
          charCount
          testID="customize-order-input"
        />

        <Text style={styles.disclaimer} testID="customize-order-disclaimer">
          {strings.orders.customizeOrderDisclaimer}
        </Text>

        <View style={styles.actions}>
          <Pressable
            testID="customize-order-cancel"
            accessibilityRole="button"
            accessibilityLabel={strings.orders.customizeOrderCancel}
            style={[styles.button, styles.cancelButton]}
            onPress={onCancel}
          >
            <Text style={styles.cancelLabel}>
              {strings.orders.customizeOrderCancel}
            </Text>
          </Pressable>
          <Pressable
            testID="customize-order-save"
            accessibilityRole="button"
            accessibilityLabel={strings.orders.customizeOrderSave}
            style={[styles.button, styles.saveButton]}
            onPress={() => onSave(text.trim())}
          >
            <Text style={styles.saveLabel}>
              {strings.orders.customizeOrderSave}
            </Text>
          </Pressable>
        </View>
      </View>
    </AppModal>
  );
}
