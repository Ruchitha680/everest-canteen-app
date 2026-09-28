import { useMemo } from 'react';
import { Image, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import logoSource from '../../../../../assets/images/e-canteen-logo.png';
import { useTheme } from '../../../../theme/ThemeProvider';
import { scale as scaleByWidth } from '../../../../utils/responsive';
import { createStyles } from './LoginHeader.styles';

export function LoginHeader() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const styles = useMemo(
    () =>
      createStyles(theme, insets.top, (base: number) =>
        scaleByWidth(width, base),
      ),
    [theme, insets.top, width],
  );

  return (
    <View style={styles.header} testID="login-header">
      <View style={styles.brandBadge}>
        <Image
          source={logoSource}
          style={styles.brandIcon}
          resizeMode="contain"
        />
      </View>
      <Text style={styles.appName}>{strings.auth.appName}</Text>
    </View>
  );
}
