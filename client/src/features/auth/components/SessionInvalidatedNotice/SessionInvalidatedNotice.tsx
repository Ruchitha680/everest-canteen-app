import { Text, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './SessionInvalidatedNotice.styles';

export function SessionInvalidatedNotice() {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.overlay} testID="session-invalidated-notice">
      <View style={styles.container}>
        <Text style={styles.icon}>🔒</Text>
        <Text style={styles.title}>{strings.auth.session.conflictTitle}</Text>
        <Text style={styles.message}>
          {strings.auth.session.invalidatedNotice}
        </Text>
      </View>
    </View>
  );
}
