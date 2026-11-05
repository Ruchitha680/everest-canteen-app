import { useMemo } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import type { Theme } from '../../theme/theme';
import logoSource from '../../../assets/images/e-canteen-logo.png';
import { createStyles } from './LoadingScreen.styles';

export function LoadingScreen() {
  const theme: Theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container} testID="loading-screen">
      <Image source={logoSource} style={styles.logo} resizeMode="contain" />
      <ActivityIndicator size="large" color={theme.colors.textOnAccent} />
    </View>
  );
}
