import { AppText as Text } from '../../../../components/AppText/AppText';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native';
import strings from '../../../../constants/strings.json';
import { AppModal } from '../../../../components/AppModal/AppModal';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { MenuCategory, MenuItem } from '../../types';
import { ALL_CATEGORY_ID } from '../../data/menuData';
import { remoteSyncEnabled } from '../../services/menuApi';
import {
  pickMenuImage,
  type PreparedMenuImage,
} from '../../services/menuImageApi';
import {
  sanitizePriceInput,
  validateDraft,
  validatePrice,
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
  imagePreviewUri?: string;
  removeImage?: boolean;
}

export interface ItemSaveResult {
  itemId?: string;
  photoUrl: string | null;
  photoError: string | null;
}

type PhotoPhase = 'idle' | 'loading';

interface ItemFormModalProps {
  visible: boolean;
  categories: MenuCategory[];
  items?: MenuItem[];
  defaultCategoryId?: string;
  item?: MenuItem | null;
  isEdit?: boolean;
  onSave: (draft: ItemDraft) => void | Promise<ItemSaveResult>;
  onClose: () => void;
}

const DEFAULT_QUANTITY = 1;
const QUANTITY_FLOOR = 1;
const QUANTITY_CEILING = 20;

export function ItemFormModal({
  visible,
  categories,
  items = [],
  defaultCategoryId,
  item,
  isEdit = false,
  onSave,
  onClose,
}: ItemFormModalProps) {
  const theme = useTheme();
  const { width: viewportWidth, height: viewportHeight } =
    useWindowDimensions();
  const modalMaxWidth =
    viewportWidth >= theme.dimensions.desktopBreakpoint
      ? theme.dimensions.itemFormModalWideMaxWidth
      : theme.dimensions.itemFormModalMaxWidth;
  const modalWidth = Math.min(
    modalMaxWidth,
    Math.max(0, viewportWidth - theme.spacing.xl * 2),
  );
  const columnsStacked =
    modalWidth < theme.dimensions.itemFormColumnsBreakpoint;
  const contentMaxHeight = Math.max(
    0,
    Math.round(viewportHeight * theme.dimensions.itemFormViewportMaxRatio) -
      theme.spacing.xl * 2,
  );
  const styles = useMemo(
    () => createStyles(theme, { columnsStacked, contentMaxHeight }),
    [theme, columnsStacked, contentMaxHeight],
  );

  const selectableCategories = useMemo(
    () => categories.filter((category) => category.id !== ALL_CATEGORY_ID),
    [categories],
  );

  function resolveCategoryId(preferred?: string | null): string {
    const candidate = preferred ?? defaultCategoryId;
    const matched = selectableCategories.find((c) => c.id === candidate);
    return matched?.id ?? selectableCategories[0]?.id ?? '';
  }

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState(DEFAULT_QUANTITY);
  const [categoryId, setCategoryId] = useState(
    resolveCategoryId(item?.categoryId),
  );

  const [errors, setErrors] = useState<ItemFormErrors>({});
  const [pendingPhoto, setPendingPhoto] = useState<PreparedMenuImage | null>(
    null,
  );
  const [removeStoredPhoto, setRemoveStoredPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoPhase, setPhotoPhase] = useState<PhotoPhase>('idle');
  const [saving, setSaving] = useState(false);
  const [focusedControl, setFocusedControl] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const [openedMode, setOpenedMode] = useState(isEdit);

  const prevVisibleRef = useRef<boolean | null>(null);
  useEffect(() => {
    const previouslyVisible = prevVisibleRef.current;
    prevVisibleRef.current = visible;

    if (!visible || previouslyVisible) {
      return;
    }
    setOpenedMode(isEdit);
    setName(item?.name ?? '');
    setDescription(item?.description ?? '');
    setPrice(item ? String(item.price) : '');
    setQuantity(item?.minQuantity ?? DEFAULT_QUANTITY);
    setCategoryId(resolveCategoryId(item?.categoryId));
    setErrors({});
    setPendingPhoto(null);
    setRemoveStoredPhoto(false);
    setPhotoError(null);
    setPhotoPhase('idle');
    setSaving(false);
    setFocusedControl(null);
    submittingRef.current = false;
  }, [visible, item, isEdit]);

  const photosEnabled = remoteSyncEnabled();
  const storedPhoto = item?.imageUrl ?? null;
  const previewUri =
    pendingPhoto?.uri ?? (removeStoredPhoto ? null : storedPhoto);
  const hasPhoto = previewUri !== null;
  const photoBusy = photoPhase === 'loading';
  const photoControlId = hasPhoto ? 'photo-change' : 'photo-pick';

  const numericPrice = Number(price.trim());
  const priceValidationError = validatePrice(price);
  const visiblePriceError =
    errors.price ?? (price.trim().length > 0 ? priceValidationError : null);
  const canSave =
    name.trim().length > 0 &&
    priceValidationError === null &&
    categoryId.length > 0;
  const saveDisabled = !canSave || photoBusy || saving;

  const atMinQuantity = quantity <= QUANTITY_FLOOR;
  const atMaxQuantity = quantity >= QUANTITY_CEILING;

  function focusHandlers(id: string) {
    return {
      onFocus: () => setFocusedControl(id),
      onBlur: () =>
        setFocusedControl((current) => (current === id ? null : current)),
    };
  }

  function chooseCategory(id: string): void {
    setCategoryId(id);
    setErrors((current) =>
      current.name === strings.menu.nameDuplicate
        ? { ...current, name: undefined }
        : current,
    );
  }

  function changeQuantity(next: number): void {
    setQuantity(Math.min(QUANTITY_CEILING, Math.max(QUANTITY_FLOOR, next)));
  }

  async function choosePhoto(): Promise<void> {
    setPhotoPhase('loading');
    try {
      const picked = await pickMenuImage();
      if (!picked) {
        setPhotoPhase('idle');
        return;
      }
      setPendingPhoto(picked);
      setRemoveStoredPhoto(false);
      setPhotoError(null);
      setPhotoPhase('idle');
    } catch (error) {
      setPhotoPhase('idle');
      setPhotoError((error as Error).message);
    }
  }

  function removePhoto(): void {
    setPendingPhoto(null);
    setRemoveStoredPhoto(Boolean(storedPhoto));
    setPhotoError(null);
  }

  function submit(): void {
    if (submittingRef.current || photoBusy || saving) {
      return;
    }
    const nextErrors = validateDraft(
      {
        name,
        description,
        price,
        minQuantity: String(quantity),
        categoryId,
      },
      items,
      item?.id,
    );
    if (Object.values(nextErrors).some(Boolean)) {
      setErrors(nextErrors);
      return;
    }

    submittingRef.current = true;
    const draft: ItemDraft = {
      name: name.trim(),
      description: description.trim(),
      price: Math.floor(numericPrice * 100) / 100,
      minQuantity: quantity,
      categoryId,
      imagePreviewUri: pendingPhoto?.uri,
      removeImage: removeStoredPhoto,
    };

    setSaving(true);
    void (async () => {
      let result: ItemSaveResult | void;
      try {
        result = await onSave(draft);
      } catch (error) {
        submittingRef.current = false;
        setSaving(false);
        setPhotoError((error as Error).message);
        return;
      }
      if (result?.photoError) {
        submittingRef.current = false;
        setSaving(false);
        setPhotoError(result.photoError);
        return;
      }
      submittingRef.current = false;
      setSaving(false);
      onClose();
    })();
  }

  return (
    <AppModal
      visible={visible}
      onClose={onClose}
      closeOnOutsidePress={false}
      presentation="dialog"
      maxWidth={modalMaxWidth}
      dialogPaddingVertical={theme.spacing.xl}
    >
      <View style={styles.sheet} testID="item-form-modal">
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.sheetContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>
            {openedMode
              ? strings.menu.editItemTitle
              : strings.menu.addItemTitle}
          </Text>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              {strings.menu.itemPhotoLabel}
            </Text>
            {photosEnabled ? (
              <>
                <View style={styles.photoRow}>
                  <View style={styles.photoTile}>
                    {hasPhoto && previewUri ? (
                      <Image
                        testID="form-item-photo-preview"
                        accessibilityLabel={strings.menu.itemPhotoLabel}
                        source={{ uri: previewUri }}
                        resizeMode="cover"
                        style={styles.photoPreview}
                      />
                    ) : (
                      <Text
                        style={styles.photoEmptyText}
                        testID="form-item-photo-empty"
                      >
                        {strings.menu.itemPhotoEmpty}
                      </Text>
                    )}
                    {hasPhoto ? (
                      <Pressable
                        testID="form-item-photo-remove"
                        accessibilityRole="button"
                        accessibilityLabel={strings.menu.itemPhotoRemove}
                        onPress={removePhoto}
                        style={({ pressed }) => [
                          styles.photoRemoveButton,
                          pressed ? styles.photoRemoveButtonPressed : null,
                        ]}
                      >
                        <Text style={styles.photoRemoveText}>×</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <Pressable
                    testID={
                      hasPhoto
                        ? 'form-item-photo-change'
                        : 'form-item-photo-pick'
                    }
                    accessibilityRole="button"
                    accessibilityLabel={
                      hasPhoto
                        ? strings.menu.itemPhotoChange
                        : strings.menu.itemPhotoAdd
                    }
                    onPress={() => {
                      void choosePhoto();
                    }}
                    disabled={photoBusy}
                    {...focusHandlers(photoControlId)}
                    style={({ pressed }) => [
                      styles.uploadButton,
                      pressed && !photoBusy ? styles.uploadButtonPressed : null,
                      focusedControl === photoControlId
                        ? styles.uploadButtonFocused
                        : null,
                      photoBusy ? styles.uploadButtonDisabled : null,
                    ]}
                  >
                    <Text style={styles.uploadButtonText}>
                      {hasPhoto
                        ? strings.menu.itemPhotoChange
                        : strings.menu.itemPhotoAdd}
                    </Text>
                    {photoBusy ? (
                      <ActivityIndicator
                        testID="form-item-photo-busy"
                        size="small"
                        color={theme.colors.accent}
                      />
                    ) : null}
                  </Pressable>
                </View>
                <Text style={styles.photoHint} testID="form-item-photo-hint">
                  {strings.menu.itemPhotoAddFormats}
                </Text>
              </>
            ) : (
              <Text
                style={styles.photoNotice}
                testID="form-item-photo-sync-off"
              >
                {strings.menu.itemPhotoSyncOff}
              </Text>
            )}
            {photoError ? (
              <Text style={styles.errorText} testID="form-item-photo-error">
                {photoError}
              </Text>
            ) : null}
          </View>

          <TextInputField
            label={strings.menu.itemNameLabel}
            placeholder={strings.menu.itemNamePlaceholder}
            testID="form-item-name"
            errorTestID="form-error-name"
            value={name}
            error={errors.name}
            autoCapitalize="words"
            returnKeyType="next"
            style={styles.field}
            labelStyle={styles.inputLabel}
            shellStyle={styles.inputShell}
            focusShellStyle={styles.inputFocused}
            inputStyle={styles.inputCentered}
            onChangeText={(text) => {
              setName(text);
              setErrors((current) => ({ ...current, name: undefined }));
            }}
          />
          <TextInputField
            label={strings.menu.itemDescriptionLabel}
            placeholder={strings.menu.itemDescriptionPlaceholder}
            testID="form-item-description"
            errorTestID="form-error-description"
            value={description}
            error={errors.description}
            multiline
            returnKeyType="next"
            style={styles.field}
            labelStyle={styles.inputLabel}
            shellStyle={styles.multilineShell}
            focusShellStyle={styles.inputFocused}
            inputStyle={styles.multilineInput}
            onChangeText={(text) => {
              setDescription(text);
              setErrors((current) => ({ ...current, description: undefined }));
            }}
          />
          <View style={styles.fieldsRow}>
            <View style={styles.halfField}>
              <TextInputField
                label={strings.menu.itemPriceLabel}
                placeholder={strings.menu.itemPricePlaceholder}
                testID="form-item-price"
                errorTestID="form-error-price"
                value={price}
                error={visiblePriceError}
                shellStyle={styles.inputShell}
                focusShellStyle={styles.inputFocused}
                inputStyle={styles.inputCentered}
                keyboardType="numeric"
                returnKeyType="done"
                style={styles.field}
                labelStyle={styles.inputLabel}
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
                <Text style={styles.sectionLabel}>
                  {strings.menu.itemQuantityLabel}
                </Text>
                <View style={styles.stepperShell} testID="form-item-qty">
                  <Text
                    testID="form-item-qty-count"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                    style={styles.quantityValue}
                  >
                    {quantity}
                  </Text>
                  <View style={styles.quantityDivider} />
                  <Pressable
                    testID="form-item-qty-decrement"
                    accessibilityRole="button"
                    accessibilityLabel="Decrease quantity"
                    accessibilityState={{ disabled: atMinQuantity }}
                    disabled={atMinQuantity}
                    onPress={
                      atMinQuantity
                        ? undefined
                        : () => {
                            changeQuantity(quantity - 1);
                          }
                    }
                    {...focusHandlers('qty-decrement')}
                    style={({ pressed }) => [
                      styles.quantityAction,
                      atMinQuantity ? styles.quantityActionDisabled : null,
                      focusedControl === 'qty-decrement' && !atMinQuantity
                        ? styles.quantityActionFocused
                        : null,
                      pressed && !atMinQuantity
                        ? styles.quantityActionPressed
                        : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.quantitySymbol,
                        atMinQuantity ? styles.quantitySymbolDisabled : null,
                      ]}
                    >
                      −
                    </Text>
                  </Pressable>
                  <View style={styles.quantityDivider} />
                  <Pressable
                    testID="form-item-qty-increment"
                    accessibilityRole="button"
                    accessibilityLabel="Increase quantity"
                    accessibilityState={{ disabled: atMaxQuantity }}
                    disabled={atMaxQuantity}
                    onPress={
                      atMaxQuantity
                        ? undefined
                        : () => {
                            changeQuantity(quantity + 1);
                          }
                    }
                    {...focusHandlers('qty-increment')}
                    style={({ pressed }) => [
                      styles.quantityAction,
                      atMaxQuantity ? styles.quantityActionDisabled : null,
                      focusedControl === 'qty-increment' && !atMaxQuantity
                        ? styles.quantityActionFocused
                        : null,
                      pressed && !atMaxQuantity
                        ? styles.quantityActionPressed
                        : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.quantitySymbol,
                        atMaxQuantity ? styles.quantitySymbolDisabled : null,
                      ]}
                    >
                      +
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.sectionLabel}>
              {strings.menu.itemCategoryLabel}
            </Text>
            <View
              style={styles.chipsRow}
              testID="form-category"
              accessibilityRole="radiogroup"
              accessibilityLabel={strings.menu.itemCategoryLabel}
            >
              {selectableCategories.map((category: MenuCategory) => {
                const selected = category.id === categoryId;
                const controlId = `category-${category.id}`;
                return (
                  <Pressable
                    key={category.id}
                    testID={`form-category-option-${category.id}`}
                    accessibilityRole="radio"
                    accessibilityLabel={category.label}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      chooseCategory(category.id);
                    }}
                    {...focusHandlers(controlId)}
                    style={({ pressed }) => [
                      styles.chip,
                      selected ? styles.chipSelected : null,
                      focusedControl === controlId ? styles.chipFocused : null,
                      pressed ? styles.chipPressed : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipLabel,
                        selected ? styles.chipLabelSelected : null,
                      ]}
                    >
                      {category.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>

        <View style={styles.actionsRow}>
          <Pressable
            testID="form-cancel"
            accessibilityRole="button"
            accessibilityLabel={strings.menu.cancel}
            onPress={onClose}
            {...focusHandlers('cancel')}
            style={({ pressed }) => [
              styles.button,
              focusedControl === 'cancel' ? styles.buttonFocused : null,
              pressed ? styles.buttonPressed : null,
            ]}
          >
            <Text style={styles.buttonLabel}>{strings.menu.cancel}</Text>
          </Pressable>
          <Pressable
            testID="form-save"
            accessibilityRole="button"
            accessibilityLabel={
              openedMode ? strings.menu.saveItem : strings.menu.createItem
            }
            accessibilityState={{
              disabled: saveDisabled,
              busy: photoBusy || saving,
            }}
            disabled={saveDisabled}
            onPress={submit}
            {...focusHandlers('save')}
            style={({ pressed }) => [
              styles.button,
              styles.primaryButton,
              focusedControl === 'save' && !saveDisabled
                ? styles.buttonFocused
                : null,
              saveDisabled ? styles.primaryButtonDisabled : null,
              pressed && !saveDisabled ? styles.buttonPressed : null,
            ]}
          >
            {saving ? (
              <ActivityIndicator color={theme.colors.textOnAccent} />
            ) : (
              <Text
                style={[
                  styles.buttonLabel,
                  styles.primaryLabel,
                  !canSave ? styles.primaryLabelDisabled : null,
                ]}
              >
                {openedMode ? strings.menu.saveItem : strings.menu.createItem}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </AppModal>
  );
}
