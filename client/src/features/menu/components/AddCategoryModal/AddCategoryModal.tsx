import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppModal } from '../../../../components/AppModal/AppModal';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './AddCategoryModal.styles';

interface AddCategoryModalProps {
  visible: boolean;
  existingLabels: string[];
  onSave: (label: string, emoji?: string) => void;
  onClose: () => void;
}

const MAX_LABEL_LENGTH = 30;

export function AddCategoryModal({
  visible,
  existingLabels,
  onSave,
  onClose,
}: AddCategoryModalProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const [label, setLabel] = useState('');
  const [emoji, setEmoji] = useState('');
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      return;
    }
    setLabel('');
    setEmoji('');
    submittingRef.current = false;
  }, [visible]);

  const validLabel = label.trim();
  const labelIsDuplicate = existingLabels.some(
    (existing) => existing.toLowerCase() === validLabel.toLowerCase(),
  );
  const canSave = validLabel.length > 0 && !labelIsDuplicate;

  function submit(): void {
    if (submittingRef.current) {
      return;
    }
    submittingRef.current = true;
    onSave(validLabel, emoji.trim() === '' ? undefined : emoji);
  }

  return (
    <AppModal visible={visible} onClose={onClose}>
      <View style={styles.sheet} testID="add-category-modal">
        <Text style={styles.title}>{strings.menu.addCategoryTitle}</Text>

        <Text style={styles.label}>{strings.menu.categoryNameLabel}</Text>
        <TextInput
          testID="add-category-name"
          style={styles.input}
          value={label}
          placeholder={strings.menu.categoryNamePlaceholder}
          placeholderTextColor={theme.colors.muted}
          autoCapitalize="words"
          maxLength={MAX_LABEL_LENGTH}
          onChangeText={setLabel}
        />
        {labelIsDuplicate ? (
          <Text style={styles.errorText} testID="add-category-error">
            {strings.menu.categoryNameDuplicate}
          </Text>
        ) : null}

        <Text style={styles.label}>{strings.menu.categoryEmojiLabel}</Text>
        <TextInput
          testID="add-category-emoji"
          style={styles.input}
          value={emoji}
          placeholder={strings.menu.categoryEmojiPlaceholder}
          placeholderTextColor={theme.colors.muted}
          maxLength={4}
          onChangeText={setEmoji}
        />

        <View style={styles.actionsRow}>
          <Pressable
            testID="add-category-cancel"
            onPress={onClose}
            style={styles.button}
          >
            <Text style={styles.buttonLabel}>{strings.menu.cancel}</Text>
          </Pressable>
          <Pressable
            testID="add-category-save"
            accessibilityState={{ disabled: !canSave }}
            disabled={!canSave}
            onPress={submit}
            style={[
              styles.button,
              styles.primaryButton,
              !canSave ? styles.primaryButtonDisabled : null,
            ]}
          >
            <Text style={[styles.buttonLabel, styles.primaryLabel]}>
              {strings.menu.addCategory}
            </Text>
          </Pressable>
        </View>
      </View>
    </AppModal>
  );
}
