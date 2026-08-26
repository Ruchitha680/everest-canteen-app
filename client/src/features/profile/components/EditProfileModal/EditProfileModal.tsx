import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { AppButton } from '../../../../components/AppButton/AppButton';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { ProfileView } from '../../types';
import { saveProfileEdits } from '../../services/profileService';
import { createStyles } from './EditProfileModal.styles';

// Indian mobile with country code: +91 followed by 10 digits starting with 6-9.
const INDIAN_MOBILE_PATTERN = /^\+91[6-9]\d{9}$/;
const PERSON_NAME_PATTERN = /^[A-Za-z]+(?: [A-Za-z]+)*$/;

/** Per-field copy shown directly beneath the offending input. */
interface FieldErrors {
  fullName?: string;
  phoneNumber?: string;
}

function validateFullName(value: string): string | undefined {
  const name = value.trim();
  if (name.length === 0) {
    return strings.profile.editValidation.nameRequired;
  }
  if (/ {2}/.test(name)) {
    return strings.profile.editValidation.nameSpacing;
  }
  if (!PERSON_NAME_PATTERN.test(name)) {
    return strings.profile.editValidation.nameInvalid;
  }
  return undefined;
}

function validatePhoneNumber(value: string): string | undefined {
  const phone = value.trim();
  if (phone.length === 0) {
    return strings.profile.editValidation.phoneRequired;
  }
  if (!INDIAN_MOBILE_PATTERN.test(phone)) {
    return strings.profile.editValidation.phoneInvalid;
  }
  return undefined;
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
  const [saveFailed, setSaveFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setFullName(profile.displayName);
      setEmail(profile.email ?? '');
      const raw = profile.phoneNumber ?? '';
      setPhoneNumber(raw && !raw.startsWith('+91') ? `+91${raw}` : raw);
      setFieldErrors({});
      setSaveFailed(false);
      setSaving(false);
    }
  }, [visible, profile]);

  function updateName(value: string): void {
    setFullName(value);
    if (fieldErrors.fullName) {
      setFieldErrors((current) => ({ ...current, fullName: undefined }));
    }
  }

  function updatePhone(value: string): void {
    setPhoneNumber(value);
    if (fieldErrors.phoneNumber) {
      setFieldErrors((current) => ({ ...current, phoneNumber: undefined }));
    }
  }

  async function handleSave(): Promise<void> {
    // Check if anything actually changed.
    const originalPhone = profile.phoneNumber ?? '';
    const normalizedOriginal =
      originalPhone && !originalPhone.startsWith('+91')
        ? `+91${originalPhone}`
        : originalPhone;
    const nameChanged = fullName.trim() !== (profile.displayName ?? '').trim();
    const phoneChanged = phoneNumber.trim() !== normalizedOriginal.trim();
    if (!nameChanged && !phoneChanged) {
      setFieldErrors({ phoneNumber: strings.profile.editNoChanges });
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
        <Pressable style={styles.sheet} onPress={() => {}}>
          <AppText variant="sectionHeading" style={styles.title}>
            {strings.profile.editSheetTitle}
          </AppText>

          <View style={styles.fieldGroup} testID="edit-field-name">
            <AppText variant="description" style={styles.fieldLabel}>
              {strings.profile.rows.fullName}
            </AppText>
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={updateName}
              placeholderTextColor={theme.colors.textSecondary}
              editable={!saving}
              testID="edit-input-name"
            />
            {fieldErrors.fullName ? (
              <AppText variant="description" style={styles.fieldErrorText}>
                {fieldErrors.fullName}
              </AppText>
            ) : null}
          </View>

          <View style={styles.fieldGroup} testID="edit-field-email">
            <AppText variant="description" style={styles.fieldLabel}>
              {strings.profile.rows.email}
            </AppText>
            <View style={styles.inputRow}>
              <TextInput
                style={[styles.input, styles.inputFlex, styles.disabledInput]}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholderTextColor={theme.colors.textSecondary}
                editable={false}
                testID="edit-input-email"
              />
              <Feather
                name="lock"
                size={14}
                color={theme.colors.textSecondary}
                testID="edit-email-lock"
              />
            </View>
          </View>

          <View style={styles.fieldGroup} testID="edit-field-phone">
            <AppText variant="description" style={styles.fieldLabel}>
              {strings.profile.rows.phone}
            </AppText>
            <TextInput
              style={styles.input}
              value={phoneNumber}
              onChangeText={updatePhone}
              keyboardType="phone-pad"
              placeholder="+91XXXXXXXXXX"
              placeholderTextColor={theme.colors.textSecondary}
              editable={!saving}
              testID="edit-input-phone"
            />
            {fieldErrors.phoneNumber ? (
              <AppText variant="description" style={styles.fieldErrorText}>
                {fieldErrors.phoneNumber}
              </AppText>
            ) : null}
          </View>

          {saveFailed ? (
            <AppText variant="description" style={styles.errorText}>
              {strings.profile.editSaveError}
            </AppText>
          ) : null}

          <View style={styles.actionsRow}>
            <AppButton
              label={strings.profile.editCancel}
              onPress={onClose}
              variant="destructiveOutline"
              disabled={saving}
              testID="edit-cancel"
            />
            <AppButton
              label={strings.profile.editSave}
              onPress={() => {
                void handleSave();
              }}
              disabled={saving}
              testID="edit-save"
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
