import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Image, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import logoSource from '../../../../../assets/images/e-canteen-logo.png';
import { useTheme } from '../../../../theme/ThemeProvider';
import { scale as scaleByWidth } from '../../../../utils/responsive';
import { createStyles } from './BrandHeader.styles';

export interface BrandHeaderProps {
  variant?: 'login' | 'signup';
  testID?: string;
}

export function BrandHeader({ variant = 'login', testID }: BrandHeaderProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const styles = useMemo(
    () =>
      createStyles(theme, variant, insets.top, (base: number) =>
        scaleByWidth(width, base),
      ),
    [theme, variant, insets.top, width],
  );

  return (
    <View style={styles.header} testID={testID}>
      <View style={styles.badge}>
        <Image source={logoSource} style={styles.icon} resizeMode="contain" />
      </View>
      <Text style={styles.appName}>{strings.auth.appName}</Text>
    </View>
  );
}
