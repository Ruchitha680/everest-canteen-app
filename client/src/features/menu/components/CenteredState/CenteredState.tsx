import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { type TextStyle, View } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './CenteredState.styles';

interface CenteredStateProps {
  emoji: string;
  message: string;
  testID: string;
  messageColor?: string;
  messageStyle?: TextStyle;
}

export function CenteredState({
  emoji,
  message,
  testID,
  messageColor,
  messageStyle,
}: CenteredStateProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container} testID={testID}>
      <Text style={styles.emoji}>{emoji}</Text>
      <Text
        style={[
          styles.message,
          messageColor ? { color: messageColor } : null,
          messageStyle,
        ]}
      >
        {message}
      </Text>
    </View>
  );
}
