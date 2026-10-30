import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo, useRef } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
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
  cancelLabel?: string;
  loading?: boolean;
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
  cancelLabel = strings.menu.cancel,
  loading = false,
  hideCancel = false,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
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

  const lastBodyRef = useRef(body);
  if (body) {
    lastBodyRef.current = body;
  }
  const shownBody = body || lastBodyRef.current;

  return (
    <AppModal
      visible={visible}
      onClose={onCancel}
      maxWidth={theme.dimensions.modalConfirmMaxWidth}
    >
      <View style={styles.content} testID="confirm-dialog">
        <View style={[styles.iconCircle, { backgroundColor: iconBg }]}>
          <Feather
            name={iconName}
            size={theme.typography.size.md}
            color={iconColor}
          />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{shownBody}</Text>
        <View style={styles.actions}>
          {!hideCancel ? (
            <Pressable
              testID="confirm-delete-cancel"
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              style={[styles.button, styles.cancelButton]}
              onPress={onCancel}
            >
              <Text style={styles.cancelLabel}>{cancelLabel}</Text>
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
