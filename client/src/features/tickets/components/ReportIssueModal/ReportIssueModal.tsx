import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import {
  TICKET_CATEGORIES,
  type TicketCategoryId,
  type TicketDraft,
} from '../../types';
import { BottomSheet } from '../../../menu/components/BottomSheet/BottomSheet';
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
 * category select, presented in the app's shared bottom-sheet modal.
 * Validation keeps the sheet open; valid submits hand a trimmed draft up.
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
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [errors, setErrors] = useState<ReportIssueErrors>({});
  const submittingRef = useRef(false);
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
    setCategoryOpen(false);
    setErrors({});
    submittingRef.current = false;
  }, [visible]);

  function chooseCategory(id: TicketCategoryId): void {
    setCategory(id);
    setCategoryOpen(false);
  }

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
    <BottomSheet visible={visible} onClose={onClose} maxWidth={520}>
      <View style={styles.sheet} testID="report-modal">
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetContent}
          keyboardShouldPersistTaps="handled"
        >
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
          <Pressable
            testID="report-category"
            accessibilityRole="button"
            accessibilityLabel={strings.tickets.categoryLabel}
            style={styles.selectTrigger}
            onPress={() => {
              setCategoryOpen((open) => !open);
            }}
          >
            <Text style={styles.selectValue}>
              {TICKET_CATEGORIES.find((c) => c.id === category)?.label}
            </Text>
            <Feather
              name={categoryOpen ? 'chevron-up' : 'chevron-down'}
              size={theme.typography.size.md}
              color={theme.colors.textSecondary}
            />
          </Pressable>
          {categoryOpen
            ? TICKET_CATEGORIES.map((option) => {
                const selected = option.id === category;
                return (
                  <Pressable
                    key={option.id}
                    testID={`report-category-option-${option.id}`}
                    accessibilityRole="button"
                    style={styles.selectOption}
                    onPress={() => {
                      chooseCategory(option.id);
                    }}
                  >
                    <Text
                      style={[
                        styles.selectValue,
                        selected && styles.selectValueSelected,
                      ]}
                    >
                      {`${option.emoji} ${option.label}`}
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
    </BottomSheet>
  );
}
