import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './NewTicketNotification.styles';
import type { Ticket } from '../../types';

interface NewTicketNotificationProps {
  ticket: Ticket;
  onDismiss: () => void;
  testID?: string;
}

/**
 * In-app "new ticket raised" banner shown to the Chef on both Web and Android
 * (spec 012). It is driven by the realtime ticket stream, so it appears even
 * where FCM browser push cannot render (Web). Auto-fades in like the Toast,
 * and can be closed via the dismiss button.
 */
export function NewTicketNotification({
  ticket,
  onDismiss,
  testID,
}: NewTicketNotificationProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 50);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View
      style={[styles.container, visible && styles.containerVisible]}
      testID={testID}
      accessibilityRole="alert"
    >
      <View style={styles.iconCircle}>
        <Feather name="bell" size={14} color={theme.colors.background} />
      </View>
      <View style={styles.textBlock}>
        <Text style={styles.title} numberOfLines={1}>
          {strings.tickets.notificationTitle}
        </Text>
        <Text style={styles.message} numberOfLines={2}>
          {ticket.title} · {ticket.location}
        </Text>
      </View>
      <Pressable
        onPress={onDismiss}
        style={styles.dismissButton}
        accessibilityRole="button"
        accessibilityLabel={strings.tickets.notificationDismiss}
        hitSlop={8}
        testID={testID ? `${testID}-dismiss` : undefined}
      >
        <Feather name="x" size={14} color={theme.colors.textPrimary} />
      </Pressable>
    </View>
  );
}
