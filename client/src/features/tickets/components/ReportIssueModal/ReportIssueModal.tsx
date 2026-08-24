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
} from '../../types';
import {
  validateReportIssue,
  type ReportIssueErrors,
} from '../../services/reportIssueValidation';
import { createStyles } from './ReportIssueModal.styles';

interface ReportIssueModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (draft: TicketDraft) => void;
}

const DEFAULT_CATEGORY: TicketCategoryId = 'electrician';

/**
 * Report-an-Issue form (spec 007 US2): Title + Location inputs and a fixed
 * category select (the shared app-wide dropdown), presented in the app's
 * shared modal wrapper. Validation keeps the sheet open; valid submits hand
 * a trimmed draft up.
 */
export function ReportIssueModal({
  visible,
  onClose,
  onSubmit,
}: ReportIssueModalProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<TicketCategoryId>(DEFAULT_CATEGORY);
  const [errors, setErrors] = useState<ReportIssueErrors>({});
  const submittingRef = useRef(false);
  // Bounds the category dropdown so its list stays inside this modal card.
  const sheetRef = useRef<View>(null);
  const isFormValid =
    title.trim().length > 0 && location.trim().length > 0 && !!category;

  // Every open starts from a clean slate; closing discards any draft.
  useEffect(() => {
    if (!visible) {
      return;
    }
    setTitle('');
    setLocation('');
    setCategory(DEFAULT_CATEGORY);
    setErrors({});
    submittingRef.current = false;
  }, [visible]);

  function submit(): void {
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
    onSubmit({
      title: title.trim(),
      location: location.trim(),
      category,
    });
  }

  function renderField(
    label: string,
    testID: string,
    errorTestID: string,
    value: string,
    error?: string,
    onChangeText?: (text: string) => void,
  ) {
    return (
      <View style={styles.fieldBlock}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          testID={testID}
          style={[styles.input, error ? styles.inputError : null]}
          value={value}
          placeholder={
            label === strings.tickets.titleLabel
              ? strings.tickets.titlePlaceholder
              : strings.tickets.locationPlaceholder
          }
          placeholderTextColor={theme.colors.muted}
          onChangeText={onChangeText}
        />
        {error ? (
          <Text style={styles.errorText} testID={errorTestID}>
            {error}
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
          <Text style={styles.title}>{strings.tickets.reportTitle}</Text>
          {renderField(
            strings.tickets.titleLabel,
            'report-title',
            'report-error-title',
            title,
            errors.title,
            (text) => {
              setTitle(text);
              setErrors((current) => ({ ...current, title: undefined }));
            },
          )}
          {renderField(
            strings.tickets.locationLabel,
            'report-location',
            'report-error-location',
            location,
            errors.location,
            (text) => {
              setLocation(text);
              setErrors((current) => ({ ...current, location: undefined }));
            },
          )}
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
            accessibilityLabel={strings.tickets.submit}
            disabled={!isFormValid}
            accessibilityState={{ disabled: !isFormValid }}
            onPress={submit}
            style={[
              styles.button,
              styles.primaryButton,
              isFormValid ? null : styles.primaryButtonDisabled,
            ]}
          >
            <Text style={[styles.buttonLabel, styles.primaryLabel]}>
              {strings.tickets.submit}
            </Text>
          </Pressable>
        </View>
      </View>
    </AppModal>
  );
}
