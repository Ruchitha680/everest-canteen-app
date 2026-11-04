import strings from '../../../../constants/strings.json';
import type { ServiceStatus } from '../../types';
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog';

interface ServiceStatusDialogProps {
  visible: boolean;
  nextStatus: ServiceStatus;
  onCancel: () => void;
  onConfirm: () => void;
  loading?: boolean;
}

export function ServiceStatusDialog({
  visible,
  nextStatus,
  onCancel,
  onConfirm,
  loading = false,
}: ServiceStatusDialogProps) {
  const isOpening = nextStatus === 'open';

  return (
    <ConfirmDialog
      visible={visible}
      onCancel={onCancel}
      onConfirm={onConfirm}
      title={
        isOpening
          ? strings.menu.openConfirmTitle
          : strings.menu.pauseConfirmTitle
      }
      body={
        isOpening ? strings.menu.openConfirmBody : strings.menu.pauseConfirmBody
      }
      cancelLabel={
        isOpening
          ? strings.menu.openDialogCancel
          : strings.menu.pauseDialogCancel
      }
      confirmLabel={
        isOpening
          ? strings.menu.openDialogConfirm
          : strings.menu.pauseDialogConfirm
      }
      loading={loading}
      variant={isOpening ? 'open' : 'pause'}
      presentation="dialog"
      containerTestID="service-status-dialog"
      cancelTestID="service-dialog-cancel"
      confirmTestID="service-dialog-confirm"
    />
  );
}
