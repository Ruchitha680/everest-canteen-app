import strings from '../../../../constants/strings.json';
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog';

interface ProfileDeleteDialogsProps {
  deleteModalVisible: boolean;
  deleteFinalVisible: boolean;
  deleteLoading: boolean;
  deleteError: string | null;
  deleteBlocked: boolean;
  onConfirmFirstStep: () => void;
  onConfirmFinalStep: () => Promise<void>;
  onReset: () => void;
}

export function ProfileDeleteDialogs({
  deleteModalVisible,
  deleteFinalVisible,
  deleteLoading,
  deleteError,
  deleteBlocked,
  onConfirmFirstStep,
  onConfirmFinalStep,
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
        onConfirm={onConfirmFirstStep}
        onCancel={onReset}
        onOk={onReset}
      />

      <ConfirmDialog
        visible={deleteFinalVisible}
        title={strings.profile.deleteFinalConfirmTitle}
        message={strings.profile.deleteFinalConfirmBody}
        confirmLabel={strings.profile.deleteFinalConfirmAction}
        cancelLabel={strings.profile.deleteFinalCancelAction}
        loading={deleteLoading}
        error={deleteError}
        errorTitle={
          deleteBlocked
            ? strings.profile.deleteOngoingOrdersTitle
            : strings.profile.deleteErrorTitle
        }
        onConfirm={() => {
          void onConfirmFinalStep();
        }}
        onCancel={onReset}
        onOk={onReset}
      />
    </>
  );
}
