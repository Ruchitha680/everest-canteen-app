import { useMemo } from 'react';
import { useRouter } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { AuthStatusScreen } from '../AuthStatusScreen/AuthStatusScreen';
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

  if (!isProcessing && !error) {
    return null;
  }

  return (
    <AuthStatusScreen
      containerStyle={styles.container}
      messageStyle={styles.subtitle}
      processingMessage={strings.auth.registration.completingSignIn}
      error={error}
      actionTitle={strings.auth.signIn}
      onAction={() => router.replace('/sign-in')}
    />
  );
}
