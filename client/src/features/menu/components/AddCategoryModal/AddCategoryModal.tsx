import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppModal } from '../../../../components/AppModal/AppModal';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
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
  const { width: viewportWidth } = useWindowDimensions();
  const styles = createStyles(theme, viewportWidth);
  const [label, setLabel] = useState('');
  const [selectedIcon, setSelectedIcon] = useState(CATEGORY_ICONS[0] ?? '');
  const [submitted, setSubmitted] = useState(false);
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
    setSubmitted(false);
    submittingRef.current = false;
  }, [visible]);

  const validLabel = label.trim();
  // Must start with a letter — spaces, numbers and special characters are
  // allowed after the first character.
  const labelStartsWithLetter = /^[A-Za-z]/.test(validLabel);
  const labelIsDuplicate = existingLabels.some(
    (existing) => existing.toLowerCase() === validLabel.toLowerCase(),
  );

  function submit(): void {
    if (submittingRef.current) {
      return;
    }
    if (validLabel.length === 0) {
      setSubmitted(true);
      return;
    }
    if (!labelStartsWithLetter) {
      setSubmitted(true);
      return;
    }
    if (labelIsDuplicate) {
      setSubmitted(true);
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

          <TextInputField
            label={strings.menu.categoryNameLabel}
            testID="add-category-name"
            errorTestID="add-category-error"
            value={label}
            placeholder={strings.menu.categoryNamePlaceholder}
            error={
              !submitted
                ? undefined
                : validLabel.length === 0
                  ? strings.menu.categoryNameRequired
                  : !labelStartsWithLetter
                    ? strings.menu.categoryNameInvalid
                    : labelIsDuplicate
                      ? strings.menu.categoryNameDuplicate
                      : undefined
            }
            autoCapitalize="words"
            maxLength={MAX_LABEL_LENGTH}
            returnKeyType="done"
            onSubmitEditing={submit}
            selectTextOnFocus
            onChangeText={(text) => {
              setLabel(text);
              setSubmitted(false);
            }}
          />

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
            onPress={submit}
            style={[styles.button, styles.primaryButton]}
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
