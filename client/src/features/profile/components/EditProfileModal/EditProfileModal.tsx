import { useMemo } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { AppButton } from '../../../../components/AppButton/AppButton';
import { KeyboardAvoidingContainer } from '../../../../components/KeyboardAvoidingContainer/KeyboardAvoidingContainer';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import { useTheme } from '../../../../theme/ThemeProvider';
import { NAME_MAX_LENGTH } from '../../../../utils/validation';
import { useEditProfileForm } from '../../hooks/useEditProfileForm';
import type { ProfileView } from '../../types';
import { createStyles } from './EditProfileModal.styles';

interface EditProfileModalProps {
  visible: boolean;
  profile: ProfileView;
  onClose: () => void;
  onSaved: () => void;
}

export function EditProfileModal({
  visible,
  profile,
  onClose,
  onSaved,
}: EditProfileModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const {
    fullName,
    phoneNumber,
    fieldErrors,
    infoMessage,
    saveFailed,
    saving,
    updateName,
    updatePhone,
    save,
  } = useEditProfileForm({ visible, profile, onSaved });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      testID="profile-edit-modal"
    >
      <Pressable style={styles.overlay} testID="edit-overlay">
        <KeyboardAvoidingContainer
          style={styles.center}
          behavior={Platform.OS === 'web' ? undefined : 'padding'}
        >
          <Pressable style={styles.sheet} onPress={() => {}}>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.sheetContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <AppText variant="modalHeading" style={styles.title}>
                {strings.profile.editSheetTitle}
              </AppText>

              <View style={styles.fieldsGroup}>
                <View style={styles.fieldGroup} testID="edit-field-name">
                  <TextInputField
                    label={strings.profile.rows.fullName}
                    placeholder={strings.profile.fullNamePlaceholder}
                    value={fullName}
                    onChangeText={updateName}
                    editable={!saving}
                    maxLength={NAME_MAX_LENGTH}
                    testID="edit-input-name"
                    error={fieldErrors.fullName}
                    returnKeyType="next"
                    style={styles.field}
                    labelStyle={styles.inputLabel}
                    selectTextOnFocus
                  />
                </View>

                <View style={styles.fieldGroup} testID="edit-field-phone">
                  <TextInputField
                    label={strings.profile.rows.phone}
                    placeholder={strings.profile.phonePlaceholder}
                    value={phoneNumber}
                    onChangeText={updatePhone}
                    keyboardType="phone-pad"
                    editable={!saving}
                    testID="edit-input-phone"
                    error={fieldErrors.phoneNumber}
                    returnKeyType="done"
                    style={styles.field}
                    labelStyle={styles.inputLabel}
                    onSubmitEditing={() => {
                      void save();
                    }}
                    selectTextOnFocus
                  />
                </View>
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
                      void save();
                    }}
                    disabled={saving}
                    testID="edit-save"
                  />
                </View>
              </View>
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingContainer>
      </Pressable>
    </Modal>
  );
}
