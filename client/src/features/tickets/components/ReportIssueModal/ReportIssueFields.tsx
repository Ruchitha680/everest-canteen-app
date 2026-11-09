import { AppText as Text } from '../../../../components/AppText/AppText';
import { Pressable, ScrollView, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import {
  MAX_LOCATION_LENGTH,
  MAX_TITLE_LENGTH,
} from '../../services/reportIssueValidation';
import { SELECTABLE_TICKET_CATEGORIES } from '../../types';
import type { ReportIssueStyles } from './ReportIssueModal.styles';
import type { ReportIssueForm } from './useReportIssueForm';

interface ReportIssueFieldsProps {
  form: ReportIssueForm;
  styles: ReportIssueStyles;
}

export function ReportIssueFields({
  form,
  styles,
}: ReportIssueFieldsProps) {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.sheetContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.fieldBlock}>
        <Text style={styles.label}>{strings.tickets.categoryLabel}</Text>
        <View style={styles.categoryOptions} testID="report-category">
          {SELECTABLE_TICKET_CATEGORIES.map((category) => {
            const selected = form.category === category.id;
            return (
              <Pressable
                key={category.id}
                testID={`report-category-option-${category.id}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={category.label}
                onPress={() => form.onCategoryChange(category.id)}
                style={[
                  styles.categoryOption,
                  selected ? styles.categoryOptionSelected : null,
                ]}
              >
                <Text
                  style={[
                    styles.categoryOptionLabel,
                    selected ? styles.categoryOptionLabelSelected : null,
                  ]}
                >
                  {`${category.emoji}  ${category.label}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {form.errors.category ? (
          <Text style={styles.errorText} testID="report-error-category">
            {form.errors.category}
          </Text>
        ) : null}
      </View>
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
        returnKeyType="done"
        labelStyle={styles.inputLabel}
        onChangeText={form.onLocationChange}
      />
    </ScrollView>
  );
}
