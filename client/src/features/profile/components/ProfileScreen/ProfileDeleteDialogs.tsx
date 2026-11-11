import strings from '../../../../constants/strings.json';
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog';

interface ProfileDeleteDialogsProps {
  deleteModalVisible: boolean;
  deleteLoading: boolean;
  deleteError: string | null;
  deleteBlocked: boolean;
  onConfirmFirstStep: () => void;
  onReset: () => void;
}

export function ProfileDeleteDialogs({
  deleteModalVisible,
  deleteLoading,
  deleteError,
  deleteBlocked,
  onConfirmFirstStep,
  onReset,
}: ProfileDeleteDialogsProps) {
  return (
    <>
      <ConfirmDialog
        visible={deleteModalVisible}
        title={strings.profile.deleteConfirmTitle}
        message={strings.profile.deleteConfirmBody}
        confirmLabel={strings.profile.deleteConfirmAction}
        cancelLabel={strings.profile.deleteCancelAction}
        loading={deleteLoading}
        loadingTitle={strings.profile.deleteProcessingTitle}
        loadingMessage={strings.profile.deleteProcessingMessage}
        error={deleteError}
        errorTitle={
          deleteBlocked
            ? strings.profile.deleteOngoingOrdersTitle
            : strings.profile.deleteErrorTitle
        }
        onConfirm={() => {
          onConfirmFirstStep();
        }}
        onCancel={onReset}
        onOk={onReset}
      />
    </>
  );
}
