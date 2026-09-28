import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './SceneLoader.styles';

export function SceneLoader() {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.container} testID="scene-loader">
      <ActivityIndicator size="large" color={theme.colors.accent} />
    </View>
  );
}
