import { useEffect, useState } from 'react';

import strings from '../../../constants/strings.json';
import { saveProfileEdits } from '../services/profileService';
import type { ProfileView } from '../types';
import {
  hasProfileChanges,
  normalizePhoneInput,
  toEditablePhoneNumber,
  validateFullName,
  validatePhoneNumber,
  type ProfileFieldErrors,
} from '../utils/editProfileValidation';

interface UseEditProfileFormOptions {
  visible: boolean;
  profile: ProfileView;
  onSaved: () => void;
}

export function useEditProfileForm({
  visible,
  profile,
  onSaved,
}: UseEditProfileFormOptions) {
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setFullName(profile.displayName);
      setPhoneNumber(toEditablePhoneNumber(profile.phoneNumber));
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
    setPhoneNumber(normalizePhoneInput(value));
    if (fieldErrors.phoneNumber) {
      setFieldErrors((current) => ({ ...current, phoneNumber: undefined }));
    }
    if (infoMessage) {
      setInfoMessage(null);
    }
  }

  async function save(): Promise<void> {
    if (!hasProfileChanges(profile, fullName, phoneNumber)) {
      setInfoMessage(strings.profile.editNoChanges);
      return;
    }

    const nextErrors: ProfileFieldErrors = {};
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
        phoneNumber,
      });
      onSaved();
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return {
    fullName,
    phoneNumber,
    fieldErrors,
    infoMessage,
    saveFailed,
    saving,
    updateName,
    updatePhone,
    save,
  };
}
