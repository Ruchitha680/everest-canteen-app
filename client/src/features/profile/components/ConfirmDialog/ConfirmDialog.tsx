import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { AppModal } from '../../../../components/AppModal/AppModal';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import { createStyles } from './ConfirmDialog.styles';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  loading?: boolean;
  loadingTitle?: string;
  loadingMessage?: string;
  error?: string | null;
  errorTitle?: string;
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
  loading = false,
  loadingTitle,
  loadingMessage,
  error = null,
  errorTitle,
  icon = 'alert-circle',
  onConfirm,
  onCancel,
  onOk,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, responsive),
    [theme, responsive],
  );

  return (
    <AppModal
      visible={visible}
      onClose={loading ? () => {} : onCancel}
      closeOnOutsidePress={!loading}
      maxWidth={theme.dimensions.modalConfirmMaxWidth}
      presentation="dialog"
    >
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
        <Text style={styles.title}>
          {error
            ? (errorTitle ?? title)
            : loading
              ? (loadingTitle ?? title)
              : title}
        </Text>
        <Text style={styles.message}>
          {error ?? (loading ? (loadingMessage ?? message) : message)}
        </Text>
        <View style={styles.actions}>
          {error ? (
            <Pressable
              testID="confirm-dialog-ok"
              accessibilityRole="button"
              style={[styles.button, styles.confirmButton]}
              onPress={onOk}
              hitSlop={8}
            >
              <Text style={styles.confirmLabel}>{strings.common.ok}</Text>
            </Pressable>
          ) : (
            <>
              <Pressable
                testID="confirm-dialog-cancel"
                accessibilityRole="button"
                style={[styles.button, styles.cancelButton]}
                onPress={onCancel}
                disabled={loading}
                hitSlop={8}
              >
                <Text style={styles.cancelLabel}>{cancelLabel}</Text>
              </Pressable>
              <Pressable
                testID="confirm-dialog-confirm"
                accessibilityRole="button"
                style={[styles.button, styles.confirmButton]}
                onPress={onConfirm}
                disabled={loading}
                hitSlop={8}
              >
                {loading ? (
                  <ActivityIndicator color={theme.colors.textOnAccent} />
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
