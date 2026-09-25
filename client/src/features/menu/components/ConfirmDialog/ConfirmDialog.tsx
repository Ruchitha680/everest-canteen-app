import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { AppModal } from '../../../../components/AppModal/AppModal';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './ConfirmDialog.styles';

interface ConfirmDialogProps {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  body: string;
  variant?: 'delete' | 'resolve' | 'info';
  confirmLabel?: string;
  loading?: boolean;
  /** Hides the cancel button, leaving a single confirmation/dismiss action. */
  hideCancel?: boolean;
}

export function ConfirmDialog({
  visible,
  onCancel,
  onConfirm,
  title,
  body,
  variant = 'delete',
  confirmLabel,
  loading = false,
  hideCancel = false,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const isResolve = variant === 'resolve';
  const isInfo = variant === 'info';
  const iconName = isResolve ? 'check-circle' : isInfo ? 'info' : 'trash-2';
  const iconColor =
    isResolve || isInfo ? theme.colors.accent : theme.colors.delete;
  const iconBg =
    isResolve || isInfo ? theme.colors.accentSoft : theme.colors.lightDelete;
  const buttonLabel =
    confirmLabel ??
    (isResolve ? strings.menu.confirm : strings.menu.deleteItem);

  return (
    <AppModal visible={visible} onClose={onCancel}>
      <View style={styles.content} testID="confirm-dialog">
        <View style={styles.header}>
          <View style={[styles.iconCircle, { backgroundColor: iconBg }]}>
            <Feather
              name={iconName}
              size={theme.typography.size.lg}
              color={iconColor}
            />
          </View>
          <View style={styles.textBlock}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.body}>{body}</Text>
          </View>
        </View>
        <View style={styles.actions}>
          {!hideCancel ? (
            <Pressable
              testID="confirm-delete-cancel"
              accessibilityRole="button"
              accessibilityLabel={strings.menu.cancel}
              style={[styles.button, styles.cancelButton]}
              onPress={onCancel}
            >
              <Text style={styles.cancelLabel}>{strings.menu.cancel}</Text>
            </Pressable>
          ) : null}
          <Pressable
            testID="confirm-delete-accept"
            accessibilityRole="button"
            accessibilityLabel={buttonLabel}
            accessibilityState={{ disabled: loading }}
            disabled={loading}
            style={[
              styles.button,
              isResolve
                ? styles.resolveButton
                : isInfo
                  ? styles.infoButton
                  : styles.deleteButton,
              loading ? styles.confirmButtonDisabled : null,
            ]}
            onPress={onConfirm}
          >
            {loading ? (
              <ActivityIndicator
                color={
                  isResolve || isInfo
                    ? theme.colors.accent
                    : theme.colors.delete
                }
                size="small"
              />
            ) : (
              <Text
                style={
                  isResolve
                    ? styles.resolveLabel
                    : isInfo
                      ? styles.infoLabel
                      : styles.deleteLabel
                }
              >
                {buttonLabel}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </AppModal>
  );
}
