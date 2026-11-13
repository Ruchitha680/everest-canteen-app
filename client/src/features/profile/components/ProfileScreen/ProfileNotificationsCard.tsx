import { useMemo } from 'react';
import { Platform, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { Card } from '../../../../components/Card/Card';
import { ToggleSwitch } from '../../../../components/ToggleSwitch/ToggleSwitch';
import {
  getIOSNotificationHint,
  type IOSNotificationHint,
} from '../../../../utils/browserDetection';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import { createStyles } from './ProfileNotificationsCard.styles';

const NOTIFICATION_HINTS: Record<IOSNotificationHint, string> = {
  'open-in-safari': strings.profile.notificationIOSUseSafariHint,
  'add-to-home-screen': strings.profile.notificationIOSAddToHomeScreenHint,
};

export function ProfileNotificationsCard({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: (value: boolean) => void;
}) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, responsive),
    [theme, responsive],
  );

  const hint = Platform.OS === 'web' ? getIOSNotificationHint() : null;

  return (
    <Card testID="profile-card-notifications" variant="profile" padding="none">
      <View style={styles.notificationRow}>
        <View style={styles.notificationLabelGroup}>
          <AppText variant="subtitle" style={styles.notificationLabel}>
            {strings.profile.rows.notifications}
          </AppText>
        </View>
        <View style={styles.switchControl}>
          <ToggleSwitch
            value={enabled}
            onValueChange={onToggle}
            accessibilityLabel={strings.profile.rows.notifications}
            testID="profile-notifications-toggle"
          />
        </View>
      </View>
      {hint ? (
        <View
          style={styles.notificationHintWrap}
          testID="profile-notifications-ios-hint"
        >
          <AppText variant="description" style={styles.notificationHintText}>
            {NOTIFICATION_HINTS[hint]}
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}
