import { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { AppButton } from '../../../../components/AppButton/AppButton';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { ProfileView } from '../../types';
import { saveProfileEdits } from '../../services/profileService';
import { createStyles } from './EditProfileModal.styles';
import {
  validatePersonName,
  validateIndianMobile,
  stripPhonePrefix,
  NAME_MAX_LENGTH,
} from '../../../../utils/validation';

/** Per-field copy shown directly beneath the offending input. */
interface FieldErrors {
  fullName?: string;
  phoneNumber?: string;
}

function validateFullName(value: string): string | undefined {
  return validatePersonName(value) ?? undefined;
}

function validatePhoneNumber(value: string): string | undefined {
  const phone = value.trim();
  if (phone.length === 0) {
    return strings.profile.editValidation.phoneRequired;
  }
  const sharedError = validateIndianMobile(stripPhonePrefix(phone));
  return sharedError ? strings.profile.editValidation.phoneInvalid : undefined;
}

interface EditProfileModalProps {
  visible: boolean;
  profile: ProfileView;
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Single edit entry point for the Profile screen (round 4): opens from the
 * pencil beside the display name and updates Full Name / Email / Phone via
 * the server API. `onSaved` lets the screen refetch stored truth.
 */
export function EditProfileModal({
  visible,
  profile,
  onClose,
  onSaved,
}: EditProfileModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setFullName(profile.displayName);
      setEmail(profile.email ?? '');
      const raw = profile.phoneNumber ?? '';
      setPhoneNumber(raw ? stripPhonePrefix(raw) : '');
      setFieldErrors({});
      setInfoMessage(null);
      setSaveFailed(false);
      setSaving(false);
    }
  }, [visible, profile]);

  function updateName(value: string): void {
    setFullName(value);
    if (fieldErrors.fullName) {
      setFieldErrors((current) => ({ ...current, fullName: undefined }));
    }
    if (infoMessage) {
      setInfoMessage(null);
    }
  }

  function updatePhone(value: string): void {
    const digits = value.replace(/\D+/g, '');
    setPhoneNumber(
      digits.length === 12 && digits.startsWith('91')
        ? digits.slice(2)
        : digits,
    );
    if (fieldErrors.phoneNumber) {
      setFieldErrors((current) => ({ ...current, phoneNumber: undefined }));
    }
    if (infoMessage) {
      setInfoMessage(null);
    }
  }

  async function handleSave(): Promise<void> {
    // Check if anything actually changed.
    const originalPhone = profile.phoneNumber ?? '';
    const normalizedOriginal = stripPhonePrefix(originalPhone);
    const nameChanged = fullName.trim() !== (profile.displayName ?? '').trim();
    const phoneChanged = phoneNumber.trim() !== normalizedOriginal.trim();
    if (!nameChanged && !phoneChanged) {
      setInfoMessage(strings.profile.editNoChanges);
      return;
    }

    // Validate every field independently so all problems surface at once,
    // each directly beneath its own input (real-world form behaviour).
    const nextErrors: FieldErrors = {};
    const nameError = validateFullName(fullName);
    if (nameError) {
      nextErrors.fullName = nameError;
    }
    const phoneError = validatePhoneNumber(phoneNumber);
    if (phoneError) {
      nextErrors.phoneNumber = phoneError;
    }
    if (nameError || phoneError) {
      setFieldErrors(nextErrors);
      setSaveFailed(false);
      return;
    }
    if (!profile.uid) {
      setSaveFailed(true);
      return;
    }
    setSaving(true);
    setFieldErrors({});
    setSaveFailed(false);
    try {
      await saveProfileEdits({
        uid: profile.uid,
        fullName,
        email,
        phoneNumber,
      });
      onSaved();
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      testID="profile-edit-modal"
    >
      <Pressable style={styles.overlay} testID="edit-overlay">
        <KeyboardAvoidingView
          style={styles.center}
          behavior={Platform.OS === 'web' ? undefined : 'padding'}
        >
          <Pressable style={styles.sheet} onPress={() => {}}>
            <ScrollView
              contentContainerStyle={styles.sheetContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <AppText variant="sectionHeading" style={styles.title}>
                {strings.profile.editSheetTitle}
              </AppText>

              <View style={styles.fieldGroup} testID="edit-field-name">
                <TextInputField
                  label={strings.profile.rows.fullName}
                  value={fullName}
                  onChangeText={updateName}
                  editable={!saving}
                  maxLength={NAME_MAX_LENGTH}
                  testID="edit-input-name"
                  error={fieldErrors.fullName}
                  returnKeyType="next"
                  selectTextOnFocus
                />
              </View>

              <View style={styles.fieldGroup} testID="edit-field-email">
                <TextInputField
                  label={strings.profile.rows.email}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  editable={false}
                  testID="edit-input-email"
                  trailing={
                    <Feather
                      name="lock"
                      size={14}
                      color={theme.colors.textSecondary}
                      testID="edit-email-lock"
                    />
                  }
                />
              </View>

              <View style={styles.fieldGroup} testID="edit-field-phone">
                <TextInputField
                  label={strings.profile.rows.phone}
                  value={phoneNumber}
                  onChangeText={updatePhone}
                  keyboardType="phone-pad"
                  placeholder="10-digit mobile number"
                  editable={!saving}
                  testID="edit-input-phone"
                  error={fieldErrors.phoneNumber}
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    void handleSave();
                  }}
                  selectTextOnFocus
                />
              </View>

              {infoMessage ? (
                <AppText variant="description" style={styles.infoText}>
                  {infoMessage}
                </AppText>
              ) : null}

              {saveFailed ? (
                <AppText variant="description" style={styles.errorText}>
                  {strings.profile.editSaveError}
                </AppText>
              ) : null}

              <View style={styles.actionsRow}>
                <View style={styles.actionButton}>
                  <AppButton
                    label={strings.profile.editCancel}
                    onPress={onClose}
                    variant="destructiveOutline"
                    disabled={saving}
                    testID="edit-cancel"
                  />
                </View>
                <View style={styles.actionButton}>
                  <AppButton
                    label={strings.profile.editSave}
                    onPress={() => {
                      void handleSave();
                    }}
                    disabled={saving}
                    testID="edit-save"
                  />
                </View>
              </View>
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}
