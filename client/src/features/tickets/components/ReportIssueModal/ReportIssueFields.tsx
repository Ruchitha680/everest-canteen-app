import { AppText as Text } from '../../../../components/AppText/AppText';
import type { RefObject } from 'react';
import { ScrollView, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppSelect } from '../../../../components/AppSelect/AppSelect';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import {
  MAX_LOCATION_LENGTH,
  MAX_TITLE_LENGTH,
} from '../../services/reportIssueValidation';
import { SELECTABLE_TICKET_CATEGORIES } from '../../types';
import type { ReportIssueStyles } from './ReportIssueModal.styles';
import type { ReportIssueForm } from './useReportIssueForm';

const categoryOptions = SELECTABLE_TICKET_CATEGORIES.map((option) => ({
  id: option.id,
  label: option.label,
}));

interface ReportIssueFieldsProps {
  form: ReportIssueForm;
  styles: ReportIssueStyles;
  sheetRef: RefObject<View | null>;
}

export function ReportIssueFields({
  form,
  styles,
  sheetRef,
}: ReportIssueFieldsProps) {
  return (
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
        value={form.title}
        error={form.errors.title}
        maxLength={MAX_TITLE_LENGTH}
        charCount
        charLimitMessage={strings.tickets.charLimitReached}
        returnKeyType="next"
        selectTextOnFocus
        labelStyle={styles.inputLabel}
        onChangeText={form.onTitleChange}
      />
      <TextInputField
        label={strings.tickets.locationLabel}
        placeholder={strings.tickets.locationPlaceholder}
        testID="report-location"
        errorTestID="report-error-location"
        value={form.location}
        error={form.errors.location}
        maxLength={MAX_LOCATION_LENGTH}
        charCount
        charLimitMessage={strings.tickets.charLimitReached}
        returnKeyType="next"
        labelStyle={styles.inputLabel}
        onChangeText={form.onLocationChange}
      />
      <TextInputField
        label={strings.tickets.descriptionLabel}
        placeholder={strings.tickets.descriptionPlaceholder}
        testID="report-description"
        errorTestID="report-error-description"
        value={form.description}
        error={form.errors.description}
        multiline
        returnKeyType="done"
        labelStyle={styles.inputLabel}
        onSubmitEditing={() => {
          void form.submit();
        }}
        onChangeText={form.onDescriptionChange}
      />
      <View style={styles.fieldBlock}>
        <Text style={styles.label}>{strings.tickets.categoryLabel}</Text>
        <AppSelect
          triggerTestID="report-category"
          accessibilityLabel={strings.tickets.categoryLabel}
          placeholder={strings.tickets.categoryPlaceholder}
          boundsRef={sheetRef}
          value={form.category}
          options={categoryOptions}
          onSelect={form.onCategoryChange}
        />
        {form.errors.category ? (
          <Text style={styles.errorText} testID="report-error-category">
            {form.errors.category}
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}
