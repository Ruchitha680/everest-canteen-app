import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './ProcessingOverlay.styles';

interface ProcessingOverlayProps {
  testID: string;
  message: string;
}

export function ProcessingOverlay({ testID, message }: ProcessingOverlayProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.overlay} testID={testID}>
      <ActivityIndicator size="large" color={theme.colors.orangeDeep} />

      <Text style={styles.text}>{message}</Text>
    </View>
  );
}
