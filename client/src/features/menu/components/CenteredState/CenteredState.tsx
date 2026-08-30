import { Text, View } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './CenteredState.styles';

interface CenteredStateProps {
  emoji: string;
  message: string;
  testID: string;
  messageColor?: string;
}

/** Shared centered emoji + message block for empty and paused states. */
export function CenteredState({
  emoji,
  message,
  testID,
  messageColor,
}: CenteredStateProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.container} testID={testID}>
      <Text style={styles.emoji}>{emoji}</Text>
      <Text
        style={[styles.message, messageColor ? { color: messageColor } : null]}
      >
        {message}
      </Text>
    </View>
  );
}
