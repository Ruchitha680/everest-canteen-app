import { Platform } from 'react-native';

import strings from '../../../../constants/strings.json';
import { NotificationPermissionModal } from '../../../../components/NotificationPermissionModal/NotificationPermissionModal';
import type { NotificationPopup } from '../../hooks/useNotificationToggle';

interface ProfileNotificationPopupsProps {
  popup: NotificationPopup | null;
  onClose: () => void;
}

export function ProfileNotificationPopups({
  popup,
  onClose,
}: ProfileNotificationPopupsProps) {
  if (Platform.OS !== 'web') {
    return null;
  }

  return (
    <>
      <NotificationPermissionModal
        visible={popup === 'enable'}
        onClose={onClose}
        title={strings.profile.notificationEnablePopupTitle}
        body={strings.profile.notificationEnablePopupBody}
      />

      <NotificationPermissionModal
        visible={popup === 'disable'}
        onClose={onClose}
        title={strings.profile.notificationDisablePopupTitle}
        body={strings.profile.notificationDisablePopupBody}
      />
    </>
  );
}
