import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { MenuCategory, MenuItem } from '../../types';
import { BottomSheet } from '../BottomSheet/BottomSheet';
import {
  sanitizeCountInput,
  sanitizePriceInput,
  validateDraft,
  type ItemFormErrors,
} from './itemFormValidation';
import { createStyles } from './ItemFormModal.styles';

export interface ItemDraft {
  name: string;
  description: string;
  price: number;
  minQuantity: number | null;
  categoryId: string;
}

interface ItemFormModalProps {
  visible: boolean;
  categories: MenuCategory[];
  items?: MenuItem[];
  defaultCategoryId?: string;
  item?: MenuItem | null;
  onSave: (draft: ItemDraft) => void;
  onClose: () => void;
}

const EMPTY_MIN_QTY = '1';

interface FormFieldProps {
  label: string;
  showLabel: boolean;
  testID: string;
  errorTestID: string;
  value: string;
  placeholder: string;
  error?: string | null;
  keyboardType?: 'default' | 'numeric' | 'number-pad';
  autoCapitalize?: 'none' | 'words' | 'sentences';
  multiline?: boolean;
  onChangeText: (text: string) => void;
}

/** One shared input row for both forms — labels render in Edit mode only. */
function FormField({
  label,
  showLabel,
  testID,
  errorTestID,
  value,
  placeholder,
  error,
  keyboardType = 'default',
  autoCapitalize,
  multiline = false,
  onChangeText,
}: FormFieldProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.fieldBlock}>
      {showLabel ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        testID={testID}
        style={[
          styles.input,
          multiline && styles.multiline,
          error ? styles.inputError : null,
        ]}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.muted}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        textAlignVertical={multiline ? 'top' : undefined}
        onChangeText={onChangeText}
        multiline={multiline}
      />
      {error ? (
        <Text style={styles.errorText} testID={errorTestID}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** Chef create/edit bottom sheet over local static data (spec 006, US1). */
export function ItemFormModal({
  visible,
  categories,
  items = [],
  defaultCategoryId,
  item,
  onSave,
  onClose,
}: ItemFormModalProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [minQuantity, setMinQuantity] = useState(EMPTY_MIN_QTY);
  const [categoryId, setCategoryId] = useState(
    item?.categoryId ?? defaultCategoryId ?? categories[0]?.id ?? '',
  );
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [errors, setErrors] = useState<ItemFormErrors>({});
  const submittingRef = useRef(false);

  // Every open starts from a clean slate; closing discards any draft.
  useEffect(() => {
    if (!visible) {
      return;
    }
    setName(item?.name ?? '');
    setDescription(item?.description ?? '');
    setPrice(item ? String(item.price) : '');
    setMinQuantity(
      item?.minQuantity != null ? String(item.minQuantity) : EMPTY_MIN_QTY,
    );
    setCategoryId(
      item?.categoryId ?? defaultCategoryId ?? categories[0]?.id ?? '',
    );
    setCategoryOpen(false);
    setErrors({});
    submittingRef.current = false;
  }, [visible, item, defaultCategoryId, categories]);

  const numericPrice = Number(price.trim());
  const canSave =
    name.trim().length > 0 &&
    Number.isFinite(numericPrice) &&
    numericPrice > 0 &&
    categoryId.length > 0;
  // Figma: Edit shows field labels with prefilled values; Add is
  // placeholder-only.
  const showLabels = item != null;

  function chooseCategory(id: string): void {
    setCategoryId(id);
    // Uniqueness depends on the category, so a duplicate error must go.
    setErrors((current) =>
      current.name === strings.menu.nameDuplicate
        ? { ...current, name: undefined }
        : current,
    );
    setCategoryOpen(false);
  }

  function submit(): void {
    if (submittingRef.current) {
      return;
    }
    const nextErrors = validateDraft(
      { name, description, price, minQuantity, categoryId },
      items,
      item?.id,
    );
    if (Object.values(nextErrors).some(Boolean)) {
      setErrors(nextErrors);
      return;
    }
    // Latch against rapid double-taps adding the item twice; the reset
    // effect clears the latch when the sheet reopens.
    submittingRef.current = true;
    onSave({
      name: name.trim(),
      description: description.trim(),
      price: Math.floor(numericPrice * 100) / 100,
      minQuantity: Number(minQuantity.trim()),
      categoryId,
    });
  }

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.sheet} testID="item-form-modal">
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>
            {item ? strings.menu.editItemTitle : strings.menu.addItemTitle}
          </Text>
          <FormField
            label={strings.menu.itemNameLabel}
            showLabel={showLabels}
            testID="form-item-name"
            errorTestID="form-error-name"
            value={name}
            placeholder={strings.menu.itemNameLabel}
            error={errors.name}
            autoCapitalize="words"
            onChangeText={(text) => {
              setName(text);
              setErrors((current) => ({ ...current, name: undefined }));
            }}
          />
          <FormField
            label={strings.menu.itemDescriptionLabel}
            showLabel={showLabels}
            testID="form-item-description"
            errorTestID="form-error-description"
            value={description}
            placeholder={strings.menu.itemDescriptionLabel}
            error={errors.description}
            multiline
            onChangeText={(text) => {
              setDescription(text);
              setErrors((current) => ({ ...current, description: undefined }));
            }}
          />
          <View style={styles.fieldRow}>
            <View style={styles.halfField}>
              <FormField
                label={strings.menu.itemPriceLabel}
                showLabel={showLabels}
                testID="form-item-price"
                errorTestID="form-error-price"
                value={price}
                placeholder={strings.menu.itemPriceLabel}
                error={errors.price}
                keyboardType="numeric"
                onChangeText={(text) => {
                  setPrice(sanitizePriceInput(text));
                  setErrors((current) => ({ ...current, price: undefined }));
                }}
              />
            </View>
            <View style={styles.halfField}>
              <FormField
                label={strings.menu.itemMinQtyLabel}
                showLabel={showLabels}
                testID="form-item-min-qty"
                errorTestID="form-error-min-qty"
                value={minQuantity}
                placeholder={strings.menu.itemMinQtyLabel}
                error={errors.minQty}
                keyboardType="number-pad"
                onChangeText={(text) => {
                  setMinQuantity(sanitizeCountInput(text));
                  setErrors((current) => ({ ...current, minQty: undefined }));
                }}
              />
            </View>
          </View>
          {showLabels ? (
            <Text style={styles.label}>{strings.menu.itemCategoryLabel}</Text>
          ) : null}
          <Pressable
            testID="form-category"
            accessibilityRole="button"
            accessibilityLabel={strings.menu.itemCategoryLabel}
            style={styles.selectTrigger}
            onPress={() => {
              setCategoryOpen((open) => !open);
            }}
          >
            <Text
              style={[
                styles.selectValue,
                categoryId.length === 0 && styles.selectPlaceholder,
              ]}
            >
              {categories.find((cat) => cat.id === categoryId)?.label ??
                strings.menu.itemCategoryLabel}
            </Text>
            <Feather
              name={categoryOpen ? 'chevron-up' : 'chevron-down'}
              size={theme.typography.size.md}
              color={theme.colors.textSecondary}
            />
          </Pressable>
          {categoryOpen
            ? categories.map((category) => {
                const selected = category.id === categoryId;
                return (
                  <Pressable
                    key={category.id}
                    testID={`form-category-option-${category.id}`}
                    accessibilityRole="button"
                    style={styles.selectOption}
                    onPress={() => {
                      chooseCategory(category.id);
                    }}
                  >
                    <Text
                      style={[
                        styles.selectValue,
                        selected && styles.selectValueSelected,
                      ]}
                    >
                      {`${category.emoji} ${category.label}`}
                    </Text>
                    {selected ? (
                      <Feather
                        name="check"
                        size={theme.typography.size.md}
                        color={theme.colors.accent}
                      />
                    ) : null}
                  </Pressable>
                );
              })
            : null}
        </ScrollView>
        <View style={styles.actionsRow}>
          <Pressable
            testID="form-cancel"
            onPress={onClose}
            style={styles.button}
          >
            <Text style={styles.buttonLabel}>{strings.menu.cancel}</Text>
          </Pressable>
          <Pressable
            testID="form-save"
            accessibilityState={{ disabled: !canSave }}
            onPress={submit}
            style={[styles.button, styles.primaryButton]}
          >
            <Text style={[styles.buttonLabel, styles.primaryLabel]}>
              {item ? strings.menu.saveItem : strings.menu.createItem}
            </Text>
          </Pressable>
        </View>
      </View>
    </BottomSheet>
  );
}
