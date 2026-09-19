import { useEffect, useMemo, useRef } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { PrimaryButton } from '../../../../components/PrimaryButton/PrimaryButton';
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
      <View
        style={[
          styles.container,
          { alignItems: 'center', justifyContent: 'center' },
        ]}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={[styles.subtitle, { marginTop: 16, textAlign: 'center' }]}>
          {strings.auth.emailVerified.processing}
        </Text>
      </View>
    );
  }

  if (deepLink.error) {
    return (
      <View
        style={[
          styles.container,
          { alignItems: 'center', justifyContent: 'center', padding: 24 },
        ]}
      >
        <Text
          style={[styles.subtitle, { textAlign: 'center', marginBottom: 16 }]}
        >
          {deepLink.error}
        </Text>
        <PrimaryButton
          title={strings.auth.emailVerified.backToVerify}
          onPress={() => router.replace('/screen/verify')}
        />
      </View>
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
