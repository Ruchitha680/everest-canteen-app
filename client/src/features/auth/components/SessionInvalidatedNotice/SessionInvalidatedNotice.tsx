import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './SessionInvalidatedNotice.styles';

interface SessionInvalidatedNoticeProps {
  onDismiss: () => void;
}

export function SessionInvalidatedNotice({
  onDismiss,
}: SessionInvalidatedNoticeProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.overlay} testID="session-invalidated-notice">
      <View style={styles.container}>
        <Text style={styles.icon}>🔒</Text>
        <Text style={styles.title}>
          {strings.auth.session.invalidatedTitle}
        </Text>
        <Text style={styles.message}>
          {strings.auth.session.invalidatedNotice}
        </Text>
        <Pressable
          testID="session-invalidated-dismiss"
          style={({ pressed }) => [
            styles.dismissButton,
            pressed && styles.dismissButtonPressed,
          ]}
          accessibilityRole="button"
          onPress={onDismiss}
        >
          <Text style={styles.dismissButtonText}>
            {strings.auth.session.invalidatedDismiss}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
