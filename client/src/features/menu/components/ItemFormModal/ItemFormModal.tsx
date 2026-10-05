import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Check, Upload } from 'lucide-react-native';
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
import { createStyles } from './ItemFormModal.styles';

export interface ItemDraft {
  name: string;
  description: string;
  price: number;
  minQuantity: number | null;
  maxQuantity?: number | null;
  categoryId: string;
  /**
   * Local URI of a freshly picked photo that still has to be uploaded. Held on
   * the draft rather than written onto the item because a local `file://` URI
   * is meaningless to other devices and to the stored menu.
   */
  imagePreviewUri?: string;
}

/**
 * What a save did with the photo the chef picked. The upload runs *after* the
 * save - the upload endpoint resolves an existing item, so a brand new item
 * only has an id once its fields are pushed - which is why the modal has to
 * wait on the save instead of assuming the photo is stored when it returns.
 */
export interface ItemSaveResult {
  /** Public URL of the stored photo, or `null` when nothing was stored. */
  photoUrl: string | null;
  /** Why the upload was rejected, when it was. */
  photoError: string | null;
}

/**
 * Where the photo field is in its own lifecycle. `loading` is the read-and-
 * resize that happens the moment the tile is tapped; `uploading` is the write
 * that follows the save. `uploaded` is terminal for the sheet: the item is
 * saved by then, so the only thing left is telling the chef how it went.
 */
type PhotoPhase = 'idle' | 'loading' | 'uploading' | 'uploaded';

interface ItemFormModalProps {
  visible: boolean;
  categories: MenuCategory[];
  items?: MenuItem[];
  defaultCategoryId?: string;
  item?: MenuItem | null;
  isEdit?: boolean;
  /**
   * Resolves once the item is saved *and* its photo has finished uploading, so
   * the modal can hold on to the sheet and report the outcome.
   */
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
  const [uploadedUri, setUploadedUri] = useState<string | null>(null);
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
    setUploadedUri(null);
    submittingRef.current = false;
  }, [visible, item, isEdit]);

  const photosEnabled = remoteSyncEnabled();
  const storedPhoto = item?.imageUrl ?? null;
  const previewUri = pendingPhoto?.uri ?? storedPhoto;
  const hasPhoto = previewUri !== null;
  // Reading the photo and writing it are both in-flight states for the same
  // tile, so both take it out of play and put a spinner on it.
  const photoBusy = photoPhase === 'loading' || photoPhase === 'uploading';
  const photoBusyText =
    photoPhase === 'loading'
      ? strings.menu.itemPhotoPreparing
      : strings.menu.itemPhotoUploading;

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
    // The tile says it is working the moment it is tapped: reading and
    // resizing a photo is slow enough on a phone that an unresponsive border
    // reads as a broken button.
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
      // A failed pick must never block saving the rest of the item.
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
    };

    if (!draft.imagePreviewUri) {
      onSave(draft);
      return;
    }

    setPhotoPhase('uploading');
    void (async () => {
      let result: ItemSaveResult | void;
      try {
        result = await onSave(draft);
      } catch (error) {
        // A save that threw still has to hand the chef the sheet back in a
        // state they can act on, so the pending photo is kept for a retry.
        submittingRef.current = false;
        setPhotoPhase('idle');
        setPhotoError((error as Error).message);
        return;
      }
      if (result?.photoError) {
        submittingRef.current = false;
        setPhotoPhase('idle');
        setPhotoError(result.photoError);
        return;
      }
      if (!result?.photoUrl) {
        // Nothing reached the server - sync off, or the create never landed -
        // so the photo stays on this device exactly like the item does. There
        // is no upload to report, so the sheet just closes.
        submittingRef.current = false;
        onClose();
        return;
      }
      // The local `file://` URI is meaningless on its own, so the success panel
      // shows the stored URL whenever the upload produced one.
      setUploadedUri(result?.photoUrl ?? draft.imagePreviewUri ?? null);
      setPhotoPhase('uploaded');
    })();
  }

  function finish(): void {
    setPhotoPhase('idle');
    setUploadedUri(null);
    onClose();
  }

  /**
   * The upload landed, so the form has nothing left to edit. It is replaced by
   * a single confirmation - the stored photo and a green line - rather than
   * kept on screen as a form the chef can no longer change anything in.
   */
  if (photoPhase === 'uploaded') {
    return (
      <AppModal visible={visible} onClose={onClose} closeOnOutsidePress={false}>
        <View ref={sheetRef} style={styles.sheet} testID="item-form-modal">
          {/**
           * The photo and its confirmation share one border: the chef sees the
           * same box they filled in, now holding the result, with the outcome
           * said plainly underneath it.
           */}
          <View style={styles.uploadSuccess} testID="form-item-photo-success">
            {uploadedUri ? (
              <Image
                testID="form-item-photo-uploaded"
                accessibilityLabel={strings.menu.itemPhotoLabel}
                source={{ uri: uploadedUri }}
                resizeMode="contain"
                style={styles.uploadSuccessImage}
              />
            ) : null}
            <View style={styles.uploadSuccessRow}>
              <Check size={18} color={theme.colors.success} />
              <Text style={styles.uploadSuccessText}>
                {strings.menu.itemPhotoUploadSuccess}
              </Text>
            </View>
          </View>
          <View style={styles.actionsRow}>
            <Pressable
              testID="form-done"
              accessibilityRole="button"
              onPress={finish}
              style={[styles.button, styles.primaryButton]}
            >
              <Text style={[styles.buttonLabel, styles.primaryLabel]}>
                {strings.menu.itemPhotoDone}
              </Text>
            </Pressable>
          </View>
        </View>
      </AppModal>
    );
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
            <View style={styles.halfField}>
              <TextInputField
                label={strings.menu.itemPriceLabel}
                testID="form-item-price"
                errorTestID="form-error-price"
                value={price}
                error={errors.price}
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
          <Text style={styles.label}>{strings.menu.itemPhotoLabel}</Text>
          {photosEnabled ? (
            <Pressable
              testID="form-item-photo-pick"
              accessibilityRole="button"
              accessibilityLabel={
                hasPhoto
                  ? strings.menu.itemPhotoChange
                  : strings.menu.itemPhotoAdd
              }
              onPress={() => {
                void choosePhoto();
              }}
              /**
               * An empty box is a dashed drop zone wide enough to hold its own
               * instruction; a box with a photo in it is the photo and nothing
               * else. No badge in the corner and no caption underneath: the
               * whole box is the tap target, so a mark inside it would only
               * cover the picture the chef is trying to look at.
               */
              style={[
                styles.photoTile,
                hasPhoto ? styles.photoFrame : styles.photoDropTile,
                photoBusy ? styles.photoTileBusy : null,
              ]}
              disabled={photoBusy}
            >
              {hasPhoto && previewUri ? (
                <Image
                  testID="form-item-photo-preview"
                  accessibilityLabel={strings.menu.itemPhotoLabel}
                  source={{ uri: previewUri }}
                  /**
                   * React Native defaults to `cover`, which would crop the
                   * photo inside the box. Fitting the whole image is what the
                   * chef expects to see before saving, and it matches how the
                   * photo is drawn on the menu card.
                   */
                  resizeMode="contain"
                  style={styles.photoPreview}
                />
              ) : (
                /**
                 * Icon over its own caption, both inside the dashed border:
                 * the box explains itself, so nothing has to sit next to it.
                 */
                <View style={styles.photoDropContent}>
                  <Upload size={26} color={theme.colors.accent} />
                  <Text
                    style={styles.photoDropHint}
                    testID="form-item-photo-hint"
                  >
                    {strings.menu.itemPhotoAddHint}
                  </Text>
                </View>
              )}
              {/**
               * The spinner sits on the tile rather than under it: the chef
               * tapped the box, so the box is what has to answer.
               */}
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
          ) : (
            <Text style={styles.photoNotice} testID="form-item-photo-sync-off">
              {strings.menu.itemPhotoSyncOff}
            </Text>
          )}
          {/**
           * The tile answers the tap with a spinner; the line under it names
           * which half of the job is running, so a read of the photo is never
           * mistaken for a finished one.
           */}
          {photoBusy ? (
            <View
              style={styles.photoUploading}
              testID="form-item-photo-uploading"
            >
              <ActivityIndicator
                size="small"
                color={theme.colors.accent}
                style={styles.photoUploadingSpinner}
              />
              <Text style={styles.photoUploadingText}>{photoBusyText}</Text>
            </View>
          ) : null}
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
              {openedMode ? strings.menu.saveItem : strings.menu.createItem}
            </Text>
          </Pressable>
        </View>
      </View>
    </AppModal>
  );
}
