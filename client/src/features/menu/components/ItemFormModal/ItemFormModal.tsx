import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Images, Upload } from 'lucide-react-native';
import strings from '../../../../constants/strings.json';
import { AppModal } from '../../../../components/AppModal/AppModal';
import { AppSelect } from '../../../../components/AppSelect/AppSelect';
import { QuantityStepper } from '../../../../components/QuantityStepper/QuantityStepper';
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
  type ItemFormErrors,
} from './itemFormValidation';
import { FIELD_BOX_HEIGHT, createStyles } from './ItemFormModal.styles';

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

const DEFAULT_MIN_QUANTITY = 1;
const DEFAULT_MAX_QUANTITY = 20;
const MIN_QTY_FLOOR = 1;
const MIN_QTY_CEILING = 20;
const MAX_QTY_FLOOR = 1;
const MAX_QTY_CEILING = 50;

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
  const styles = useMemo(() => createStyles(theme), [theme]);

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
  const [minQuantity, setMinQuantity] = useState(DEFAULT_MIN_QUANTITY);
  const [maxQuantity, setMaxQuantity] = useState(DEFAULT_MAX_QUANTITY);
  const [categoryId, setCategoryId] = useState(
    resolveCategoryId(item?.categoryId),
  );

  const [categoryOpen, setCategoryOpen] = useState(false);
  const [errors, setErrors] = useState<ItemFormErrors>({});
  const [pendingPhoto, setPendingPhoto] = useState<PreparedMenuImage | null>(
    null,
  );
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoPhase, setPhotoPhase] = useState<PhotoPhase>('idle');
  const [saving, setSaving] = useState(false);
  const submittingRef = useRef(false);
  const sheetRef = useRef<View>(null);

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
    setMinQuantity(item?.minQuantity ?? DEFAULT_MIN_QUANTITY);
    setMaxQuantity(item?.maxQuantity ?? DEFAULT_MAX_QUANTITY);
    setCategoryId(resolveCategoryId(item?.categoryId));
    setCategoryOpen(false);
    setErrors({});
    setPendingPhoto(null);
    setPhotoError(null);
    setPhotoPhase('idle');
    setSaving(false);
    submittingRef.current = false;
  }, [visible, item, isEdit]);

  const photosEnabled = remoteSyncEnabled();
  const storedPhoto = item?.imageUrl ?? null;
  const previewUri = pendingPhoto?.uri ?? storedPhoto;
  const hasPhoto = previewUri !== null;
  const photoBusy = photoPhase === 'loading';

  const numericPrice = Number(price.trim());
  const canSave =
    name.trim().length > 0 &&
    Number.isFinite(numericPrice) &&
    numericPrice > 0 &&
    numericPrice <= 500 &&
    categoryId.length > 0;

  function chooseCategory(id: string): void {
    setCategoryId(id);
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

  async function choosePhoto(): Promise<void> {
    setPhotoPhase('loading');
    try {
      const picked = await pickMenuImage();
      if (!picked) {
        setPhotoPhase('idle');
        return;
      }
      setPendingPhoto(picked);
      setPhotoError(null);
      setPhotoPhase('idle');
    } catch (error) {
      setPhotoPhase('idle');
      setPhotoError((error as Error).message);
    }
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

    submittingRef.current = true;
    const draft: ItemDraft = {
      name: name.trim(),
      description: description.trim(),
      price: Math.floor(numericPrice * 100) / 100,
      minQuantity,
      maxQuantity,
      categoryId,
      imagePreviewUri: pendingPhoto?.uri,
      removeImage: false,
    };

    if (!draft.imagePreviewUri) {
      onSave(draft);
      return;
    }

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
    <AppModal visible={visible} onClose={onClose} closeOnOutsidePress={false}>
      <View ref={sheetRef} style={styles.sheet} testID="item-form-modal">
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
          <TextInputField
            label={strings.menu.itemNameLabel}
            testID="form-item-name"
            errorTestID="form-error-name"
            value={name}
            error={errors.name}
            autoCapitalize="words"
            returnKeyType="next"
            onFocus={() => setCategoryOpen(false)}
            onChangeText={(text) => {
              setName(text);
              setErrors((current) => ({ ...current, name: undefined }));
            }}
          />
          <TextInputField
            label={strings.menu.itemDescriptionLabel}
            testID="form-item-description"
            errorTestID="form-error-description"
            value={description}
            error={errors.description}
            multiline
            returnKeyType="next"
            onFocus={() => setCategoryOpen(false)}
            onChangeText={(text) => {
              setDescription(text);
              setErrors((current) => ({ ...current, description: undefined }));
            }}
          />
          <View style={styles.fieldRow}>
            <View style={[styles.halfField, styles.priceField]}>
              <TextInputField
                label={strings.menu.itemPriceLabel}
                testID="form-item-price"
                errorTestID="form-error-price"
                value={price}
                error={errors.price}
                shellStyle={{
                  height: FIELD_BOX_HEIGHT,
                  justifyContent: 'center',
                }}
                inputStyle={{ paddingVertical: 0 }}
                keyboardType="numeric"
                returnKeyType="done"
                onSubmitEditing={submit}
                selectTextOnFocus
                onFocus={() => setCategoryOpen(false)}
                onChangeText={(text) => {
                  setPrice(sanitizePriceInput(text));
                  setErrors((current) => ({ ...current, price: undefined }));
                }}
              />
            </View>
            <View style={styles.halfField}>
              <View style={styles.fieldBlock}>
                <Text style={styles.label}>{strings.menu.itemMinQtyLabel}</Text>
                <View style={styles.stepperShell}>
                  <View style={styles.stepperSlot}>
                    <QuantityStepper
                      testID="form-item-min-qty"
                      quantity={minQuantity}
                      min={MIN_QTY_FLOOR}
                      max={MIN_QTY_CEILING}
                      styleOverrides={{
                        pill: { paddingVertical: theme.spacing.sm - 2 },
                      }}
                      onIncrement={() => {
                        changeMinQuantity(minQuantity + 1);
                      }}
                      onDecrement={() => {
                        changeMinQuantity(minQuantity - 1);
                      }}
                    />
                  </View>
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
                <View style={styles.stepperShell}>
                  <View style={styles.stepperSlot}>
                    <QuantityStepper
                      testID="form-item-max-qty"
                      quantity={maxQuantity}
                      min={MAX_QTY_FLOOR}
                      max={MAX_QTY_CEILING}
                      styleOverrides={{
                        pill: { paddingVertical: theme.spacing.sm - 2 },
                      }}
                      onIncrement={() => {
                        changeMaxQuantity(maxQuantity + 1);
                      }}
                      onDecrement={() => {
                        changeMaxQuantity(maxQuantity - 1);
                      }}
                    />
                  </View>
                </View>
                {errors.maxQty ? (
                  <Text style={styles.errorText} testID="form-error-max-qty">
                    {errors.maxQty}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
          <Text style={styles.label}>{strings.menu.itemPhotoLabel}</Text>
          {photosEnabled ? (
            hasPhoto && previewUri ? (
              <View style={styles.photoCard}>
                <View style={styles.photoUploadRow}>
                  <View style={styles.photoPreviewColumn}>
                    <View style={styles.photoFrame}>
                      <Image
                        testID="form-item-photo-preview"
                        accessibilityLabel={strings.menu.itemPhotoLabel}
                        source={{ uri: previewUri }}
                        resizeMode="cover"
                        style={styles.photoPreview}
                      />
                    </View>
                  </View>
                  <View style={styles.photoInfoColumn}>
                    {name.trim() ? (
                      <Text
                        style={styles.photoNameText}
                        testID="form-item-photo-name"
                        numberOfLines={2}
                      >
                        {name.trim()}
                      </Text>
                    ) : null}
                    <Pressable
                      testID="form-item-photo-change"
                      accessibilityRole="button"
                      accessibilityLabel={strings.menu.itemPhotoChange}
                      onPress={() => {
                        void choosePhoto();
                      }}
                      disabled={photoBusy}
                      style={({ pressed }) => [
                        styles.changePhotoButton,
                        pressed ? styles.changePhotoButtonPressed : null,
                        photoBusy ? styles.photoTileBusy : null,
                      ]}
                    >
                      <Images size={16} color={theme.colors.accent} />
                      <Text style={styles.changePhotoButtonText}>
                        {strings.menu.itemPhotoChange}
                      </Text>
                      {photoBusy ? (
                        <ActivityIndicator
                          testID="form-item-photo-busy"
                          size="small"
                          color={theme.colors.accent}
                          style={styles.changePhotoButtonSpinner}
                        />
                      ) : null}
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : (
              <Pressable
                testID="form-item-photo-pick"
                accessibilityRole="button"
                accessibilityLabel={strings.menu.itemPhotoAdd}
                onPress={() => {
                  void choosePhoto();
                }}
                style={[
                  styles.photoTile,
                  styles.photoDropTile,
                  photoBusy ? styles.photoTileBusy : null,
                ]}
                disabled={photoBusy}
              >
                <View style={styles.photoDropContent}>
                  <Upload size={26} color={theme.colors.accent} />
                  <Text
                    style={styles.photoDropHint}
                    testID="form-item-photo-hint"
                  >
                    {strings.menu.itemPhotoAddHint}
                  </Text>
                  <Text
                    style={styles.photoDropFormats}
                    testID="form-item-photo-formats"
                  >
                    {strings.menu.itemPhotoAddFormats}
                  </Text>
                </View>
                {photoBusy ? (
                  <View
                    style={styles.photoBusyVeil}
                    testID="form-item-photo-busy"
                  >
                    <ActivityIndicator
                      size="small"
                      color={theme.colors.accent}
                      style={styles.photoBusySpinner}
                    />
                  </View>
                ) : null}
              </Pressable>
            )
          ) : (
            <Text style={styles.photoNotice} testID="form-item-photo-sync-off">
              {strings.menu.itemPhotoSyncOff}
            </Text>
          )}
          {photoError ? (
            <Text style={styles.errorText} testID="form-item-photo-error">
              {photoError}
            </Text>
          ) : null}

          <Text style={styles.label}>{strings.menu.itemCategoryLabel}</Text>
          <AppSelect
            triggerTestID="form-category"
            accessibilityLabel={strings.menu.itemCategoryLabel}
            boundsRef={sheetRef}
            value={categoryId}
            options={selectableCategories.map((category: MenuCategory) => ({
              id: category.id,
              label: category.label,
            }))}
            open={categoryOpen}
            onOpenChange={setCategoryOpen}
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
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave || saving, busy: saving }}
            disabled={!canSave || saving}
            onPress={submit}
            style={[
              styles.button,
              styles.primaryButton,
              !canSave || saving ? styles.primaryButtonDisabled : null,
            ]}
          >
            {saving ? (
              <ActivityIndicator color={theme.colors.textOnAccent} />
            ) : (
              <Text style={[styles.buttonLabel, styles.primaryLabel]}>
                {openedMode ? strings.menu.saveItem : strings.menu.createItem}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </AppModal>
  );
}
