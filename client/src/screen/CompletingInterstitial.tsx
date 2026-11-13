import { AppText as Text } from '../components/AppText/AppText';
import { useMemo } from 'react';
import { View } from 'react-native';

import strings from '../constants/strings.json';
import { useTheme } from '../theme/ThemeProvider';
import { createStyles } from './CompletingInterstitial.styles';

export function CompletingInterstitial() {
  const theme = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.completingWrap} testID="verify-completing">
      <Text style={styles.completingText}>
        {strings.auth.registration.completingSignIn}
      </Text>
    </View>
  );
}
