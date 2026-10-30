import { AppText as Text } from '../AppText/AppText';
import { useMemo } from 'react';
import { View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './InlineWarning.styles';

interface InlineWarningProps {
  message: string;
  testID?: string;
}

export function InlineWarning({ message, testID }: InlineWarningProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container} testID={testID} accessibilityRole="alert">
      <MaterialIcons name="warning" size={14} color={theme.colors.accent} />
      <Text style={styles.message} numberOfLines={3}>
        {message}
      </Text>
    </View>
  );
}
