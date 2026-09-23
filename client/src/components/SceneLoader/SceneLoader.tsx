import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './SceneLoader.styles';

/**
 * Themed full-height loader for authenticated tab scenes. It deliberately
 * paints no background of its own: the tab scene container is themed (via the
 * navigator's `sceneStyle`) so this view sits on the per-tab surface while the
 * session restores, keeping a reload from flashing the navigator's white.
 */
export function SceneLoader() {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.container} testID="scene-loader">
      <ActivityIndicator size="large" color={theme.colors.accent} />
    </View>
  );
}
