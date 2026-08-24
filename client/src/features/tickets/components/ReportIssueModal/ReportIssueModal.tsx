import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppModal } from '../../../../components/AppModal/AppModal';
import { AppSelect } from '../../../../components/AppSelect/AppSelect';
import { useTheme } from '../../../../theme/ThemeProvider';
import {
  TICKET_CATEGORIES,
  type TicketCategoryId,
  type TicketDraft,
  type TicketEditDraft,
} from '../../types';
import {
  validateReportIssue,
  type ReportIssueErrors,
} from '../../services/reportIssueValidation';
import { createStyles } from './ReportIssueModal.styles';

interface ReportIssueModalProps {
  visible: boolean;
  onClose: () => void;
  /**
   * Resolves to true once the draft persisted. A false outcome keeps the
   * sheet open with an inline error so the entered data survives (spec 010:
   * failed saves never lose or corrupt the ticket).
   */
  onSubmit: (draft: TicketDraft) => Promise<boolean>;
  /** Edit mode reuses this sheet prefilled; only title/location/category. */
  mode?: 'report' | 'edit';
  initialValues?: TicketEditDraft;
}

const DEFAULT_CATEGORY: TicketCategoryId = 'electrician';

/**
 * Raise/Edit-Ticket form (spec 007 US2, spec 010 US1): Title + Location
 * inputs, optional multiline description and the shared category select,
 * presented in the app's shared modal wrapper. Validation keeps the sheet
 * open; a rejected submit surfaces an inline error instead of closing.
 */
export function ReportIssueModal({
  visible,
  onClose,
  onSubmit,
  mode = 'report',
  initialValues,
}: ReportIssueModalProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const isEditMode = mode === 'edit';
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TicketCategoryId>(DEFAULT_CATEGORY);
  const [errors, setErrors] = useState<ReportIssueErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  // Bounds the category dropdown so its list stays inside this modal card.
  const sheetRef = useRef<View>(null);
  const isFormValid =
    title.trim().length > 0 && location.trim().length > 0 && !!category;

  // Every open starts from a clean slate (edit mode from the given values);
  // closing discards any unsubmitted draft.
  useEffect(() => {
    if (!visible) {
      return;
    }
    setTitle(initialValues?.title ?? '');
    setLocation(initialValues?.location ?? '');
    setDescription('');
    setCategory(initialValues?.category ?? DEFAULT_CATEGORY);
    setErrors({});
    setSubmitError(null);
    submittingRef.current = false;
  }, [visible, initialValues]);

  async function submit(): Promise<void> {
    if (submittingRef.current) {
      return;
    }
    const nextErrors = validateReportIssue({ title, location });
    if (Object.values(nextErrors).some(Boolean)) {
      setErrors(nextErrors);
      return;
    }
    if (!isFormValid) {
      return;
    }
    // Latch against rapid double-taps creating duplicate tickets.
    submittingRef.current = true;
    setSubmitError(null);
    const succeeded = await onSubmit({
      title: title.trim(),
      location: location.trim(),
      category,
      description: description.trim(),
    });
    if (!succeeded) {
      setSubmitError(
        isEditMode
          ? strings.tickets.updateFailed
          : strings.tickets.reportFailed,
      );
      submittingRef.current = false;
    }
  }

  function renderField(options: {
    label: string;
    placeholder: string;
    testID: string;
    value: string;
    error?: string;
    errorTestID?: string;
    onChangeText?: (text: string) => void;
    multiline?: boolean;
  }) {
    return (
      <View style={styles.fieldBlock}>
        <Text style={styles.label}>{options.label}</Text>
        <TextInput
          testID={options.testID}
          style={[
            styles.input,
            options.error ? styles.inputError : null,
            options.multiline ? styles.multilineInput : null,
          ]}
          value={options.value}
          placeholder={options.placeholder}
          placeholderTextColor={theme.colors.muted}
          onChangeText={options.onChangeText}
          multiline={options.multiline}
        />
        {options.error && options.errorTestID ? (
          <Text style={styles.errorText} testID={options.errorTestID}>
            {options.error}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <AppModal visible={visible} onClose={onClose} maxWidth={520}>
      <View ref={sheetRef} style={styles.sheet} testID="report-modal">
        {/* Plain view, not a ScrollView: a scrolling ancestor would clip
            AppSelect's absolutely-anchored option list. */}
        <View style={styles.sheetContent}>
          <Text style={styles.title}>
            {isEditMode
              ? strings.tickets.editTitle
              : strings.tickets.reportTitle}
          </Text>
          {renderField({
            label: strings.tickets.titleLabel,
            placeholder: strings.tickets.titlePlaceholder,
            testID: 'report-title',
            value: title,
            error: errors.title,
            errorTestID: 'report-error-title',
            onChangeText: (text) => {
              setTitle(text);
              setErrors((current) => ({ ...current, title: undefined }));
            },
          })}
          {renderField({
            label: strings.tickets.locationLabel,
            placeholder: strings.tickets.locationPlaceholder,
            testID: 'report-location',
            value: location,
            error: errors.location,
            errorTestID: 'report-error-location',
            onChangeText: (text) => {
              setLocation(text);
              setErrors((current) => ({ ...current, location: undefined }));
            },
          })}
          {renderField({
            label: strings.tickets.descriptionLabel,
            placeholder: strings.tickets.descriptionPlaceholder,
            testID: 'report-description',
            value: description,
            onChangeText: setDescription,
            multiline: true,
          })}
          <Text style={styles.label}>{strings.tickets.categoryLabel}</Text>
          <AppSelect
            triggerTestID="report-category"
            accessibilityLabel={strings.tickets.categoryLabel}
            boundsRef={sheetRef}
            value={category}
            options={TICKET_CATEGORIES.map((option) => ({
              id: option.id,
              label: option.label,
            }))}
            onSelect={(id) => {
              setCategory(id as TicketCategoryId);
            }}
          />
        </View>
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
            disabled={!isFormValid}
            accessibilityState={{ disabled: !isFormValid }}
            onPress={() => {
              void submit();
            }}
            style={[
              styles.button,
              styles.primaryButton,
              isFormValid ? null : styles.primaryButtonDisabled,
            ]}
          >
            <Text style={[styles.buttonLabel, styles.primaryLabel]}>
              {isEditMode
                ? strings.tickets.saveChanges
                : strings.tickets.submit}
            </Text>
          </Pressable>
        </View>
      </View>
    </AppModal>
  );
}
