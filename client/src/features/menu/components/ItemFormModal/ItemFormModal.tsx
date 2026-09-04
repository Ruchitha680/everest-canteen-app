import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppModal } from '../../../../components/AppModal/AppModal';
import { AppSelect } from '../../../../components/AppSelect/AppSelect';
import { QuantityStepper } from '../../../../components/QuantityStepper/QuantityStepper';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { MenuCategory, MenuItem } from '../../types';
import { ALL_CATEGORY_ID } from '../../data/menuData';
import {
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
  maxQuantity?: number | null;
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

const DEFAULT_MIN_QUANTITY = 1;
const DEFAULT_MAX_QUANTITY = 20;
/** Stepper bounds for Min Qty — same floor the validator enforces. */
const MIN_QTY_FLOOR = 1;
const MIN_QTY_CEILING = 20;
/** Stepper bounds for Max Qty — must stay at or above the minimum. */
const MAX_QTY_FLOOR = 1;
const MAX_QTY_CEILING = 50;

interface FormFieldProps {
  label: string;
  testID: string;
  errorTestID: string;
  value: string;
  placeholder: string;
  error?: string | null;
  keyboardType?: 'default' | 'numeric' | 'number-pad';
  autoCapitalize?: 'none' | 'words' | 'sentences';
  multiline?: boolean;
  onChangeText: (text: string) => void;
  returnKeyType?: 'next' | 'done';
  onSubmitEditing?: () => void;
  selectTextOnFocus?: boolean;
}

/** One shared labelled input row used by both the Add and Edit forms. */
function FormField({
  label,
  testID,
  errorTestID,
  value,
  placeholder,
  error,
  keyboardType = 'default',
  autoCapitalize,
  multiline = false,
  onChangeText,
  returnKeyType,
  onSubmitEditing,
  selectTextOnFocus,
}: FormFieldProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.fieldBlock}>
      <Text style={styles.label}>{label}</Text>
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
        {...(returnKeyType ? { returnKeyType } : {})}
        {...(onSubmitEditing ? { onSubmitEditing } : {})}
        selectTextOnFocus={selectTextOnFocus}
      />
      {error ? (
        <Text style={styles.errorText} testID={errorTestID}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** Chef create/edit modal over local static data (spec 006, US1). */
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

  // The "All" pseudo-category is a browsing filter, never a real bucket to
  // file an item under — keep it out of the add/edit dropdown.
  const selectableCategories = categories.filter(
    (category) => category.id !== ALL_CATEGORY_ID,
  );

  // Resolve a valid selectable category, falling back to the first real one
  // (e.g. when the current tab is "All").
  function resolveCategoryId(preferred?: string | null): string {
    const candidate = preferred ?? defaultCategoryId;
    const matched = selectableCategories.find((c) => c.id === candidate);
    return matched?.id ?? selectableCategories[0]?.id ?? '';
  }

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [minQuantity, setMinQuantity] = useState(DEFAULT_MIN_QUANTITY);
  const [maxQuantity, setMaxQuantity] = useState(DEFAULT_MAX_QUANTITY);
  const [categoryId, setCategoryId] = useState(
    resolveCategoryId(item?.categoryId),
  );
  const [errors, setErrors] = useState<ItemFormErrors>({});
  const submittingRef = useRef(false);
  // Bounds the category dropdown so its list stays inside this modal card.
  const sheetRef = useRef<View>(null);

  // Every open starts from a clean slate; closing discards any draft. This
  // resets only on the open/close transition so live category or item updates
  // (e.g. the realtime Firestore/poll channel) never clear the draft the chef
  // is typing. The first render counts as an open when initially visible (e.g.
  // the modal mounts straight into Edit mode).
  const prevVisibleRef = useRef<boolean | null>(null);
  useEffect(() => {
    const previouslyVisible = prevVisibleRef.current;
    prevVisibleRef.current = visible;
    // Reset on the open transition and on the first render when the modal
    // starts open (e.g. it mounts straight into Edit). Live category or item
    // updates while open never re-fire this, so a typed draft survives the
    // realtime Firestore/poll channel.
    if (!visible || previouslyVisible) {
      return;
    }
    setName(item?.name ?? '');
    setDescription(item?.description ?? '');
    setPrice(item ? String(item.price) : '');
    setMinQuantity(item?.minQuantity ?? DEFAULT_MIN_QUANTITY);
    setMaxQuantity(item?.maxQuantity ?? DEFAULT_MAX_QUANTITY);
    setCategoryId(resolveCategoryId(item?.categoryId));
    setErrors({});
    submittingRef.current = false;
  }, [visible, item]);

  const numericPrice = Number(price.trim());
  const canSave =
    name.trim().length > 0 &&
    Number.isFinite(numericPrice) &&
    numericPrice > 0 &&
    categoryId.length > 0;

  function chooseCategory(id: string): void {
    setCategoryId(id);
    // Uniqueness depends on the category, so a duplicate error must go.
    setErrors((current) =>
      current.name === strings.menu.nameDuplicate
        ? { ...current, name: undefined }
        : current,
    );
  }

  function changeMinQuantity(next: number): void {
    setMinQuantity(Math.min(MIN_QTY_CEILING, Math.max(MIN_QTY_FLOOR, next)));
    setErrors((current) => ({ ...current, minQty: undefined }));
  }

  function changeMaxQuantity(next: number): void {
    setMaxQuantity(Math.min(MAX_QTY_CEILING, Math.max(MAX_QTY_FLOOR, next)));
    setErrors((current) => ({ ...current, maxQty: undefined }));
  }

  function submit(): void {
    if (submittingRef.current) {
      return;
    }
    const nextErrors = validateDraft(
      {
        name,
        description,
        price,
        minQuantity: String(minQuantity),
        maxQuantity: String(maxQuantity),
        categoryId,
      },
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
      minQuantity,
      maxQuantity,
      categoryId,
    });
  }

  return (
    <AppModal visible={visible} onClose={onClose} closeOnOutsidePress={false}>
      <View ref={sheetRef} style={styles.sheet} testID="item-form-modal">
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.sheetContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>
            {item ? strings.menu.editItemTitle : strings.menu.addItemTitle}
          </Text>
          <FormField
            label={strings.menu.itemNameLabel}
            testID="form-item-name"
            errorTestID="form-error-name"
            value={name}
            placeholder={strings.menu.itemNameLabel}
            error={errors.name}
            autoCapitalize="words"
            returnKeyType="next"
            onChangeText={(text) => {
              setName(text);
              setErrors((current) => ({ ...current, name: undefined }));
            }}
          />
          <FormField
            label={strings.menu.itemDescriptionLabel}
            testID="form-item-description"
            errorTestID="form-error-description"
            value={description}
            placeholder={strings.menu.itemDescriptionLabel}
            error={errors.description}
            multiline
            returnKeyType="next"
            onChangeText={(text) => {
              setDescription(text);
              setErrors((current) => ({ ...current, description: undefined }));
            }}
          />
          <View style={styles.fieldRow}>
            <View style={styles.halfField}>
              <FormField
                label={strings.menu.itemPriceLabel}
                testID="form-item-price"
                errorTestID="form-error-price"
                value={price}
                placeholder={strings.menu.itemPriceLabel}
                error={errors.price}
                keyboardType="numeric"
                returnKeyType="done"
                onSubmitEditing={submit}
                selectTextOnFocus
                onChangeText={(text) => {
                  setPrice(sanitizePriceInput(text));
                  setErrors((current) => ({ ...current, price: undefined }));
                }}
              />
            </View>
            <View style={styles.halfField}>
              <View style={styles.fieldBlock}>
                <Text style={styles.label}>{strings.menu.itemMinQtyLabel}</Text>
                <View style={styles.stepperSlot}>
                  <QuantityStepper
                    testID="form-item-min-qty"
                    quantity={minQuantity}
                    min={MIN_QTY_FLOOR}
                    max={MIN_QTY_CEILING}
                    onIncrement={() => {
                      changeMinQuantity(minQuantity + 1);
                    }}
                    onDecrement={() => {
                      changeMinQuantity(minQuantity - 1);
                    }}
                  />
                </View>
                {errors.minQty ? (
                  <Text style={styles.errorText} testID="form-error-min-qty">
                    {errors.minQty}
                  </Text>
                ) : null}
              </View>
            </View>
            <View style={styles.halfField}>
              <View style={styles.fieldBlock}>
                <Text style={styles.label}>{strings.menu.itemMaxQtyLabel}</Text>
                <View style={styles.stepperSlot}>
                  <QuantityStepper
                    testID="form-item-max-qty"
                    quantity={maxQuantity}
                    min={MAX_QTY_FLOOR}
                    max={MAX_QTY_CEILING}
                    onIncrement={() => {
                      changeMaxQuantity(maxQuantity + 1);
                    }}
                    onDecrement={() => {
                      changeMaxQuantity(maxQuantity - 1);
                    }}
                  />
                </View>
                {errors.maxQty ? (
                  <Text style={styles.errorText} testID="form-error-max-qty">
                    {errors.maxQty}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
          <Text style={styles.label}>{strings.menu.itemCategoryLabel}</Text>
          <AppSelect
            triggerTestID="form-category"
            accessibilityLabel={strings.menu.itemCategoryLabel}
            boundsRef={sheetRef}
            placeholder={strings.menu.itemCategoryLabel}
            value={categoryId}
            options={selectableCategories.map((category: MenuCategory) => ({
              id: category.id,
              label: category.label,
            }))}
            onSelect={chooseCategory}
          />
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
            disabled={!canSave}
            onPress={submit}
            style={[
              styles.button,
              styles.primaryButton,
              !canSave ? styles.primaryButtonDisabled : null,
            ]}
          >
            <Text style={[styles.buttonLabel, styles.primaryLabel]}>
              {item ? strings.menu.saveItem : strings.menu.createItem}
            </Text>
          </Pressable>
        </View>
      </View>
    </AppModal>
  );
}
