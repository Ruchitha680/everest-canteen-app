import { AppText as Text } from '../../../../components/AppText/AppText';
import { useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import strings from '../../../../constants/strings.json';
import { AuthStatusScreen } from '../../components/AuthStatusScreen/AuthStatusScreen';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useDeepLinkVerification } from '../../hooks/useDeepLinkVerification';
import { notifyOriginalTab } from '../../services/emailLinkHandoff';
import { createStyles } from './EmailVerifiedScreen.styles';

export function EmailVerifiedScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const styles = useMemo(
    () => createStyles(theme, insets.top, insets.bottom),
    [theme, insets.top, insets.bottom],
  );
  const { mode, oobCode, email } = useLocalSearchParams<{
    mode?: string;
    oobCode?: string;
    email?: string;
  }>();

  const deepLink = useDeepLinkVerification({ mode, oobCode, email });
  const broadcastRef = useRef(false);

  useEffect(() => {
    if (deepLink.verifiedEmail && !broadcastRef.current && oobCode) {
      broadcastRef.current = true;
      notifyOriginalTab(oobCode);
    }
  }, [deepLink.verifiedEmail, oobCode]);

  if (deepLink.isProcessing) {
    return (
      <AuthStatusScreen
        containerStyle={styles.container}
        messageStyle={styles.subtitle}
        processingMessage={strings.auth.emailVerified.processing}
      />
    );
  }

  if (deepLink.error) {
    return (
      <AuthStatusScreen
        containerStyle={styles.container}
        messageStyle={styles.subtitle}
        processingMessage={strings.auth.emailVerified.processing}
        error={deepLink.error}
        actionTitle={strings.auth.emailVerified.backToVerify}
        onAction={() => router.replace('/screen/verify')}
      />
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.inner}>
        <Text style={styles.title}>{strings.auth.emailVerified.title}</Text>
        <Text style={styles.message}>
          {strings.auth.emailVerified.returnToPreviousTab}
        </Text>
      </View>
    </View>
  );
}
