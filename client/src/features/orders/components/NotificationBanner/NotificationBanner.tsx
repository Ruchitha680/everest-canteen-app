import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './NotificationBanner.styles';

interface NotificationBannerProps {
  onEnable: () => void;
  onDismiss: () => void;
  enabling?: boolean;
  testID?: string;
}

/**
 * Orders-Ongoing banner shown while the user has items in the cart but
 * order notifications are turned off. Presentational only - visibility and
 * dismissal are owned by the OrdersScreen.
 */
export function NotificationBanner({
  onEnable,
  onDismiss,
  enabling = false,
  testID,
}: NotificationBannerProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.shadowWrap} testID={testID}>
      <View style={styles.card}>
        <View style={styles.strip} />

        <View style={styles.content}>
          <View style={styles.headerRow}>
            <View style={styles.iconCircle}>
              <Text style={styles.iconLetter}>i</Text>
            </View>

            <View style={styles.textColumn}>
              <Text style={styles.heading} testID="notification-banner-title">
                {strings.orders.notificationBannerTitle}
              </Text>
              <Text style={styles.body} testID="notification-banner-body">
                {strings.orders.notificationBannerBody}
              </Text>

              <Pressable
                testID="notification-banner-enable"
                onPress={onEnable}
                disabled={enabling}
                accessibilityRole="button"
                accessibilityLabel={strings.orders.notificationBannerEnable}
                style={styles.enableButton}
              >
                {enabling ? (
                  <ActivityIndicator
                    size="small"
                    color={theme.colors.muted}
                    testID="notification-banner-enable-loading"
                  />
                ) : (
                  <Text style={styles.enableLabel}>
                    {strings.orders.notificationBannerEnable}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>

        <Pressable
          testID="notification-banner-close"
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel={strings.orders.notificationBannerCloseLabel}
          hitSlop={8}
          style={styles.closeButton}
        >
          <MaterialIcons name="close" size={22} color={theme.colors.muted} />
        </Pressable>
      </View>
    </View>
  );
}
