import { Text, View } from 'react-native';
import strings from '../../constants/strings.json';
import { styles } from './Greeting.styles';

export function Greeting() {
  return (
    <View style={styles.container}>
      <Text style={styles.greeting}>{strings.home.greeting}</Text>
      <Text style={styles.subtitle}>{strings.home.subtitle}</Text>
    </View>
  );
}
