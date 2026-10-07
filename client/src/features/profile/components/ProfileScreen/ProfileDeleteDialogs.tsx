import strings from '../../../../constants/strings.json';
import type { DeleteAccountFlow } from '../../hooks/useDeleteAccountFlow';
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog';

interface ProfileDeleteDialogsProps {
  flow: DeleteAccountFlow;
}

export function ProfileDeleteDialogs({ flow }: ProfileDeleteDialogsProps) {
  const {
    deleteModalVisible,
    deleteFinalVisible,
    deleteLoading,
    deleteError,
    deleteBlocked,
    resetDeleteFlow,
    confirmFirstStep,
    confirmFinalStep,
  } = flow;

  return (
    <>
      <ConfirmDialog
        visible={deleteModalVisible}
        title={strings.profile.deleteConfirmTitle}
        message={strings.profile.deleteConfirmBody}
        confirmLabel={strings.profile.deleteConfirmAction}
        cancelLabel={strings.profile.deleteCancelAction}
        onConfirm={confirmFirstStep}
        onCancel={resetDeleteFlow}
        onOk={resetDeleteFlow}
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
          void confirmFinalStep();
        }}
        onCancel={resetDeleteFlow}
        onOk={resetDeleteFlow}
      />
    </>
  );
}
