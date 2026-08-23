import { Text, View } from 'react-native';
import { Redirect } from 'expo-router';

import { isRole } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './StubScreen.styles';

interface StubScreenProps {
  message: string;
}

/** Role-guarded placeholder for tabs whose content ships later (spec 006). */
export function StubScreen({ message }: StubScreenProps) {
  const session = useSession();
  const theme = useTheme();
  const styles = createStyles(theme);

  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}
