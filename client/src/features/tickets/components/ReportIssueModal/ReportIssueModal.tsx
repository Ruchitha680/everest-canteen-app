import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppModal } from '../../../../components/AppModal/AppModal';
import { AppSelect } from '../../../../components/AppSelect/AppSelect';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import { useTheme } from '../../../../theme/ThemeProvider';
import {
  ALL_CATEGORY_ID,
  TICKET_CATEGORIES,
  type TicketCategoryId,
  type TicketDraft,
  type TicketEditDraft,
} from '../../types';
import {
  validateReportIssue,
  MAX_TITLE_LENGTH,
  MAX_LOCATION_LENGTH,
  type ReportIssueErrors,
} from '../../services/reportIssueValidation';
import { createStyles } from './ReportIssueModal.styles';

interface ReportIssueModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (draft: TicketDraft) => Promise<boolean>;
  mode?: 'report' | 'edit';
  initialValues?: TicketEditDraft;
}

const DEFAULT_CATEGORY: TicketCategoryId = 'electrician';

/** The sheet must never outgrow the viewport so its scroll area can take over. */
function maxSheetHeight(windowHeight: number, keyboardHeight: number): number {
  const available = windowHeight - keyboardHeight;
  return Math.min(Math.round(available * 0.92), 680);
}

export function ReportIssueModal({
  visible,
  onClose,
  onSubmit,
  mode = 'report',
  initialValues,
}: ReportIssueModalProps) {
  const theme = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const styles = createStyles(
    theme,
    maxSheetHeight(windowHeight, keyboardHeight),
  );
  const isEditMode = mode === 'edit';
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TicketCategoryId>(DEFAULT_CATEGORY);
  const [errors, setErrors] = useState<ReportIssueErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const sheetRef = useRef<View>(null);

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const prevVisibleRef = useRef(false);
  useEffect(() => {
    if (visible) {
      if (!prevVisibleRef.current) {
        if (isEditMode && initialValues) {
          setTitle(initialValues.title);
          setLocation(initialValues.location);
          setDescription(initialValues.description ?? '');
          setCategory(initialValues.category);
        } else {
          // A freshly-opened Report (Add) form always starts blank, even if
          // a previous session was cancelled mid-entry or was an Edit.
          setTitle('');
          setLocation('');
          setDescription('');
          setCategory(DEFAULT_CATEGORY);
        }
        setErrors({});
        setSubmitError(null);
        submittingRef.current = false;
      }
    }
    prevVisibleRef.current = visible;
  }, [visible, isEditMode, initialValues]);

  async function submit(): Promise<void> {
    if (submittingRef.current) {
      return;
    }
    const nextErrors = validateReportIssue({
      title,
      location,
      description,
      category,
    });
    if (Object.values(nextErrors).some(Boolean)) {
      setErrors(nextErrors);
      return;
    }
    if (
      isEditMode &&
      initialValues &&
      title.trim() === initialValues.title &&
      location.trim() === initialValues.location &&
      category === initialValues.category &&
      description.trim() === (initialValues.description ?? '').trim()
    ) {
      setSubmitError(strings.tickets.noChanges);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    const succeeded = await onSubmit({
      title: title.trim(),
      location: location.trim(),
      category,
      description: description.trim(),
    });
    if (succeeded) {
      setTitle('');
      setLocation('');
      setDescription('');
      setCategory(DEFAULT_CATEGORY);
    } else {
      setSubmitError(
        isEditMode
          ? strings.tickets.updateFailed
          : strings.tickets.reportFailed,
      );
    }
    submittingRef.current = false;
    setSubmitting(false);
  }

  return (
    <AppModal
      visible={visible}
      onClose={onClose}
      maxWidth={520}
      closeOnOutsidePress={false}
    >
      <View ref={sheetRef} style={styles.sheet} testID="report-modal">
        <Text style={styles.title}>
          {isEditMode ? strings.tickets.editTitle : strings.tickets.reportTitle}
        </Text>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.sheetContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TextInputField
            label={strings.tickets.titleLabel}
            placeholder={strings.tickets.titlePlaceholder}
            testID="report-title"
            errorTestID="report-error-title"
            value={title}
            error={errors.title}
            maxLength={MAX_TITLE_LENGTH}
            returnKeyType="next"
            selectTextOnFocus
            onChangeText={(text) => {
              setTitle(text);
              setErrors((current) => ({ ...current, title: undefined }));
            }}
          />
          <TextInputField
            label={strings.tickets.locationLabel}
            placeholder={strings.tickets.locationPlaceholder}
            testID="report-location"
            errorTestID="report-error-location"
            value={location}
            error={errors.location}
            maxLength={MAX_LOCATION_LENGTH}
            returnKeyType="next"
            onChangeText={(text) => {
              setLocation(text);
              setErrors((current) => ({ ...current, location: undefined }));
            }}
          />
          <TextInputField
            label={strings.tickets.descriptionLabel}
            placeholder={strings.tickets.descriptionPlaceholder}
            testID="report-description"
            errorTestID="report-error-description"
            value={description}
            error={errors.description}
            multiline
            returnKeyType="done"
            onSubmitEditing={() => {
              void submit();
            }}
            onChangeText={(text) => {
              setDescription(text);
              setErrors((current) => ({ ...current, description: undefined }));
            }}
          />
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>
              {strings.tickets.categoryLabel}
              <Text style={styles.required}> *</Text>
            </Text>
            <AppSelect
              triggerTestID="report-category"
              accessibilityLabel={strings.tickets.categoryLabel}
              boundsRef={sheetRef}
              value={category}
              options={TICKET_CATEGORIES.filter(
                (c) => c.id !== ALL_CATEGORY_ID,
              ).map((option) => ({
                id: option.id,
                label: option.label,
              }))}
              onSelect={(id) => {
                setCategory(id as TicketCategoryId);
                setErrors((current) => ({ ...current, category: undefined }));
              }}
            />
            {errors.category ? (
              <Text style={styles.errorText} testID="report-error-category">
                {errors.category}
              </Text>
            ) : null}
          </View>
        </ScrollView>
        {submitError ? (
          <Text style={styles.errorText} testID="report-error-submit">
            {submitError}
          </Text>
        ) : null}
        <View style={styles.actionsRow}>
          <Pressable
            testID="report-cancel"
            accessibilityRole="button"
            accessibilityLabel={strings.tickets.cancel}
            onPress={onClose}
            style={styles.button}
          >
            <Text style={styles.buttonLabel}>{strings.tickets.cancel}</Text>
          </Pressable>
          <Pressable
            testID="report-submit"
            accessibilityRole="button"
            accessibilityLabel={
              isEditMode ? strings.tickets.saveChanges : strings.tickets.submit
            }
            accessibilityState={{ disabled: submitting }}
            disabled={submitting}
            onPress={() => {
              void submit();
            }}
            style={[
              styles.button,
              styles.primaryButton,
              submitting ? styles.primaryButtonDisabled : null,
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={theme.colors.textOnAccent} />
            ) : (
              <Text style={[styles.buttonLabel, styles.primaryLabel]}>
                {isEditMode
                  ? strings.tickets.saveChanges
                  : strings.tickets.submit}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </AppModal>
  );
}
