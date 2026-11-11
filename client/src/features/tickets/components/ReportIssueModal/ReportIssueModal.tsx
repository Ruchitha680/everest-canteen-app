import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';

import { View, useWindowDimensions } from 'react-native';

import strings from '../../../../constants/strings.json';

import { AppModal } from '../../../../components/AppModal/AppModal';

import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';

import type { TicketDraft, TicketEditDraft } from '../../types';

import { maxSheetHeight } from '../sheetLayout';

import { ReportFormActions } from './ReportFormActions';

import { ReportIssueFields } from './ReportIssueFields';

import { createStyles } from './ReportIssueModal.styles';

import { useReportIssueForm } from './useReportIssueForm';

interface ReportIssueModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (draft: TicketDraft) => Promise<boolean>;
  mode?: 'report' | 'edit';
  initialValues?: TicketEditDraft;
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
  const responsive = useResponsive();

  const styles = useMemo(
    () => createStyles(theme, maxSheetHeight(windowHeight), responsive),
    [theme, windowHeight, responsive.width],
  );

  const isEditMode = mode === 'edit';
  const form = useReportIssueForm({
    visible,
    isEditMode,
    initialValues,
    onSubmit,
  });

  return (
    <AppModal visible={visible} onClose={onClose} closeOnOutsidePress={false}>
      <View style={styles.sheet} testID="report-modal">
        <Text style={styles.title}>
          {isEditMode ? strings.tickets.editTitle : strings.tickets.reportTitle}
        </Text>
        {!isEditMode ? (
          <Text style={styles.subtitle}>{strings.tickets.reportSubtitle}</Text>
        ) : null}
        <ReportIssueFields form={form} styles={styles} />

        {form.submitError ? (
          <Text style={styles.errorText} testID="report-error-submit">
            {form.submitError}
          </Text>
        ) : null}

        <ReportFormActions
          form={form}
          styles={styles}
          isEditMode={isEditMode}
          onClose={onClose}
        />
      </View>
    </AppModal>
  );
}
