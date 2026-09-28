import { useMemo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { PrimaryButton } from '../../../../components/PrimaryButton/PrimaryButton';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './CompleteProfileRedirect.styles';

export function CompleteProfileRedirect({
  isProcessing,
  error,
}: {
  isProcessing: boolean;
  error: string | null;
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useRouter();

  if (isProcessing) {
    return (
      <View
        style={[
          styles.container,
          {
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />

        <Text
          style={[
            styles.subtitle,
            {
              marginTop: 16,
              textAlign: 'center',
            },
          ]}
        >
          {strings.auth.registration.completingSignIn}
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View
        style={[
          styles.container,
          {
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          },
        ]}
      >
        <Text
          style={[
            styles.subtitle,
            {
              textAlign: 'center',
              marginBottom: 16,
            },
          ]}
        >
          {error}
        </Text>

        <PrimaryButton
          title={strings.auth.signIn}
          onPress={() => router.replace('/sign-in')}
        />
      </View>
    );
  }

  return null;
}
