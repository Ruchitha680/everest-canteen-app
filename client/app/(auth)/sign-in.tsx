import { Text, View } from 'react-native';
import strings from '../../src/constants/strings.json';
import { useTheme } from '../../src/theme/ThemeProvider';

export default function SignIn() {
  const theme = useTheme();

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          fontFamily: theme.typography.family.semibold,
          fontSize: theme.typography.size.xl,
          color: theme.colors.heading,
        }}
      >
        {strings.auth.signIn.title}
      </Text>
    </View>
  );
}
