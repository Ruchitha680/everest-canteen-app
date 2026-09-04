import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppModal } from '../../../../components/AppModal/AppModal';
import { useTheme } from '../../../../theme/ThemeProvider';
import { CATEGORY_ICONS } from './categoryIcons';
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
  const [selectedIcon, setSelectedIcon] = useState(CATEGORY_ICONS[0] ?? '');
  const submittingRef = useRef(false);

  // A genuine open (mount starting open, or transitioning closed→open) starts
  // from a clean slate. Live category/emoji updates while open never re-fire,
  // and a failed validation (e.g. duplicate name) is preserved on the same
  // open so the chef's typed label and chosen icon are not lost.
  const prevVisibleRef = useRef<boolean | null>(null);
  useEffect(() => {
    const previouslyVisible = prevVisibleRef.current;
    prevVisibleRef.current = visible;
    if (!visible || previouslyVisible) {
      return;
    }
    setLabel('');
    setSelectedIcon(CATEGORY_ICONS[0] ?? '');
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
    onSave(validLabel, selectedIcon);
  }

  return (
    <AppModal visible={visible} onClose={onClose} closeOnOutsidePress={false}>
      <View style={styles.sheet} testID="add-category-modal">
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.sheetContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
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
            returnKeyType="done"
            onSubmitEditing={submit}
            selectTextOnFocus
          />
          {labelIsDuplicate ? (
            <Text style={styles.errorText} testID="add-category-error">
              {strings.menu.categoryNameDuplicate}
            </Text>
          ) : null}

          <Text style={styles.label}>{strings.menu.pickIconLabel}</Text>
          <View style={styles.iconGrid} testID="add-category-icon-grid">
            {CATEGORY_ICONS.map((name) => {
              const active = name === selectedIcon;
              return (
                <Pressable
                  key={name}
                  testID={`add-category-icon-${name}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setSelectedIcon(name);
                  }}
                  style={[styles.iconTile, active && styles.iconTileSelected]}
                >
                  <Text
                    style={[
                      styles.iconGlyph,
                      active && styles.iconGlyphSelected,
                    ]}
                  >
                    {name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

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
