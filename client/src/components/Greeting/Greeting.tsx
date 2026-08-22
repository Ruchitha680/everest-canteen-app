import { useMemo } from 'react';
import { Text, View } from 'react-native';
import strings from '../../constants/strings.json';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './Greeting.styles';

export function Greeting() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <Text style={styles.greeting}>{strings.home.greeting}</Text>
      <Text style={styles.subtitle}>{strings.home.subtitle}</Text>
    </View>
  );
}
