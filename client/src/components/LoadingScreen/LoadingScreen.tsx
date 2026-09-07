import { ActivityIndicator, Image, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import type { Theme } from '../../theme/theme';
import logoSource from '../../../assets/images/e-canteen-logo.png';
import { createStyles } from './LoadingScreen.styles';

/**
 * Full-screen themed loader shown while the app bootstraps (fonts load and
 * the first route mounts). It renders before the ThemeProvider-rest of the
 * tree is ready, so it must stay self-contained and text-free: the background
 * and spinner ink flip with the active color scheme so a cold start or reload
 * never exposes a blank white screen in dark mode.
 */
export function LoadingScreen() {
  const theme: Theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.container} testID="loading-screen">
      <Image source={logoSource} style={styles.logo} resizeMode="contain" />
      <ActivityIndicator size="large" color={theme.colors.onSplash} />
    </View>
  );
}
