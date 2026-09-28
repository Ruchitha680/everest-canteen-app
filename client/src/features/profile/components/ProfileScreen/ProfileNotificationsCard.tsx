import { useMemo } from 'react';
import { Platform, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { Card } from '../../../../components/Card/Card';
import { ToggleSwitch } from '../../../../components/ToggleSwitch/ToggleSwitch';
import {
  getIOSNotificationHint,
  type IOSNotificationHint,
} from '../../../../utils/browserDetection';
import { useTheme } from '../../../../theme/ThemeProvider';
import { radius } from '../../../../theme/radius';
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
  const styles = useMemo(() => createStyles(theme), [theme]);

  const hint = Platform.OS === 'web' ? getIOSNotificationHint() : null;

  return (
    <Card
      testID="profile-card-notifications"
      padding="tight"
      radius={radius.field}
    >
      <View style={styles.notificationRow}>
        <Feather
          name="bell"
          size={20}
          color={enabled ? theme.colors.green : theme.colors.muted}
          style={styles.notificationIcon}
        />
        <View style={styles.notificationLabelGroup}>
          <AppText variant="subtitle" style={styles.notificationLabel}>
            {strings.profile.rows.notifications}
          </AppText>
        </View>
        <View style={styles.switchControl}>
          <ToggleSwitch
            value={enabled}
            onValueChange={(value) => {
              onToggle(value);
            }}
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
