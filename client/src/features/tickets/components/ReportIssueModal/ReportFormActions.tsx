import { AppText as Text } from '../../../../components/AppText/AppText';
import { ActivityIndicator, Pressable, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { ReportIssueStyles } from './ReportIssueModal.styles';
import type { ReportIssueForm } from './useReportIssueForm';

interface ReportFormActionsProps {
  form: ReportIssueForm;
  styles: ReportIssueStyles;
  isEditMode: boolean;
  onClose: () => void;
}

export function ReportFormActions({
  form,
  styles,
  isEditMode,
  onClose,
}: ReportFormActionsProps) {
  const theme = useTheme();

  return (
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
        accessibilityState={{ disabled: form.submitting }}
        disabled={form.submitting}
        onPress={() => {
          void form.submit();
        }}
        style={[
          styles.button,
          styles.primaryButton,
          form.submitting ? styles.primaryButtonDisabled : null,
        ]}
      >
        {form.submitting ? (
          <ActivityIndicator color={theme.colors.textOnAccent} />
        ) : (
          <Text style={[styles.buttonLabel, styles.primaryLabel]}>
            {isEditMode ? strings.tickets.saveChanges : strings.tickets.submit}
          </Text>
        )}
      </Pressable>
    </View>
  );
}
