import { Text, View } from 'react-native';

import strings from '../constants/strings.json';
import { useVerifyStyles } from '../features/auth/hooks/useVerifyStyles';

export function CompletingInterstitial() {
  const styles = useVerifyStyles();

  return (
    <View style={styles.completingWrap} testID="verify-completing">
      <Text style={styles.completingText}>
        {strings.auth.registration.completingSignIn}
      </Text>
    </View>
  );
}
