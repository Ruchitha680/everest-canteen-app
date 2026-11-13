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
  variant?: 'delete' | 'resolve' | 'info' | 'open' | 'pause';
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  hideCancel?: boolean;
  presentation?: 'auto' | 'dialog';
  containerTestID?: string;
  cancelTestID?: string;
  confirmTestID?: string;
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
  presentation = 'auto',
  containerTestID = 'confirm-dialog',
  cancelTestID = 'confirm-delete-cancel',
  confirmTestID = 'confirm-delete-accept',
}: ConfirmDialogProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isResolve = variant === 'resolve';
  const isInfo = variant === 'info';
  const isOpen = variant === 'open';
  const isPause = variant === 'pause';
  const isService = isOpen || isPause;
  const iconName = isOpen
    ? 'play-circle'
    : isPause
      ? 'pause'
      : isResolve
        ? 'check-circle'
        : isInfo
          ? 'info'
          : 'trash-2';
  const iconColor =
    isOpen || isResolve || isInfo ? theme.colors.accent : theme.colors.delete;
  const iconBg =
    isResolve || isInfo ? theme.colors.accentSoft : theme.colors.lightDelete;
  const iconBorderColor = isOpen
    ? theme.colors.accent
    : isPause
      ? theme.colors.deleteBorder
      : undefined;
  const buttonLabel =
    confirmLabel ??
    (isResolve || isOpen || isPause
      ? strings.menu.confirm
      : strings.menu.deleteItem);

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
      presentation={presentation}
    >
      <View
        style={[styles.content, isService ? styles.serviceContent : null]}
        testID={containerTestID}
      >
        <View
          style={[
            styles.iconCircle,
            !isService ? { backgroundColor: iconBg } : null,
            isService ? styles.serviceIconCircle : null,
            isService ? { borderColor: iconBorderColor } : null,
          ]}
        >
          <Feather
            name={iconName}
            size={
              isService ? theme.typography.size.xl : theme.typography.size.md
            }
            color={iconColor}
          />
        </View>
        <Text style={[styles.title, isService ? styles.serviceTitle : null]}>
          {title}
        </Text>
        <Text style={styles.body}>{shownBody}</Text>
        <View
          style={[styles.actions, isService ? styles.serviceActions : null]}
        >
          {!hideCancel ? (
            <Pressable
              testID={cancelTestID}
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              style={
                isService
                  ? [styles.serviceButton, styles.serviceCancelButton]
                  : [styles.button, styles.cancelButton]
              }
              onPress={onCancel}
            >
              <Text
                numberOfLines={isService ? 1 : undefined}
                style={
                  isService
                    ? [styles.serviceButtonLabel, styles.serviceCancelLabel]
                    : styles.cancelLabel
                }
              >
                {cancelLabel}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            testID={confirmTestID}
            accessibilityRole="button"
            accessibilityLabel={buttonLabel}
            accessibilityState={{ disabled: loading }}
            disabled={loading}
            style={[
              isService ? styles.serviceButton : styles.button,
              isOpen
                ? styles.openButton
                : isPause
                  ? styles.pauseButton
                  : isResolve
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
                  isService
                    ? theme.colors.dialogButtonText
                    : isResolve || isInfo
                      ? theme.colors.accent
                      : theme.colors.delete
                }
                size="small"
              />
            ) : (
              <Text
                numberOfLines={isService ? 1 : undefined}
                style={
                  isService
                    ? [styles.serviceButtonLabel, styles.serviceConfirmLabel]
                    : isResolve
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
