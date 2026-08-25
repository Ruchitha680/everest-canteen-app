import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { AppModal } from '../../../../components/AppModal/AppModal';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './ConfirmDialog.styles';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  loading: boolean;
  error: string | null;
  icon?: string;
  onConfirm: () => void;
  onCancel: () => void;
  onOk: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  loading,
  error,
  icon = 'alert-circle',
  onConfirm,
  onCancel,
  onOk,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <AppModal visible={visible} onClose={onCancel}>
      <View style={styles.content} testID="confirm-dialog">
        <View style={styles.iconCircle}>
          {loading ? (
            <ActivityIndicator size="large" color={theme.colors.accent} />
          ) : (
            <Feather
              name={icon as 'alert-circle'}
              size={theme.typography.size.lg}
              color={error ? theme.colors.delete : theme.colors.accent}
            />
          )}
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{error ?? message}</Text>
        <View style={styles.actions}>
          {error ? (
            <Pressable
              testID="confirm-dialog-ok"
              accessibilityRole="button"
              style={[styles.button, styles.confirmButton]}
              onPress={onOk}
            >
              <Text style={styles.confirmLabel}>OK</Text>
            </Pressable>
          ) : (
            <>
              <Pressable
                testID="confirm-dialog-cancel"
                accessibilityRole="button"
                style={[styles.button, styles.cancelButton]}
                onPress={onCancel}
                disabled={loading}
              >
                <Text style={styles.cancelLabel}>{cancelLabel}</Text>
              </Pressable>
              <Pressable
                testID="confirm-dialog-confirm"
                accessibilityRole="button"
                style={[styles.button, styles.confirmButton]}
                onPress={onConfirm}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={theme.colors.textPrimary} />
                ) : (
                  <Text style={styles.confirmLabel}>{confirmLabel}</Text>
                )}
              </Pressable>
            </>
          )}
        </View>
      </View>
    </AppModal>
  );
}
