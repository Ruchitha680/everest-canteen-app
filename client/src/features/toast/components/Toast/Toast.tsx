import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './Toast.styles';

interface ToastProps {
  message: string;
  onDismiss: () => void;
  testID?: string;
}

export function Toast({ message, onDismiss, testID }: ToastProps) {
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
        <MaterialIcons
          name="error"
          size={14}
          color={theme.colors.textPrimary}
        />
      </View>
      <Text style={styles.message} numberOfLines={3}>
        {message}
      </Text>
      <Pressable
        onPress={onDismiss}
        style={styles.dismissButton}
        accessibilityRole="button"
        accessibilityLabel="Dismiss notification"
        hitSlop={8}
        testID={testID ? `${testID}-dismiss` : undefined}
      >
        <MaterialIcons
          name="close"
          size={14}
          color={theme.colors.textPrimary}
        />
      </Pressable>
    </View>
  );
}
