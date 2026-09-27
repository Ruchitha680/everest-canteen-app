import { Image, Text, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import logoSource from '../../../../../assets/images/e-canteen-logo.png';
import { useLoginStyles } from '../../hooks/useLoginStyles';

export function LoginHeader() {
  const styles = useLoginStyles();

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
