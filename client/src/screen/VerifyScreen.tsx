import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import strings from '../constants/strings.json';
import { AppTextInput } from '../components/AppTextInput/AppTextInput';
import { AppButton } from '../components/AppButton/AppButton';
import { InlineWarning } from '../components/InlineWarning/InlineWarning';
import { KeyboardAvoidingContainer } from '../components/KeyboardAvoidingContainer/KeyboardAvoidingContainer';
import { useTheme } from '../theme/ThemeProvider';
import { useRegistration } from '../hooks/useRegistration';
import { useVerificationDetection } from '../features/auth/hooks/useVerificationDetection';
import { subscribeToVerifyReturn } from '../features/auth/services/emailLinkHandoff';
import { peekPendingRegistrationEmail } from '../features/auth/services/verifiedEmailSource';
import { dimensions } from '../theme/dimensions';
import { scale as scaleByWidth } from '../utils/responsive';
import { SUBMIT_LABEL_SIZE } from '../features/auth/components/LoginScreen/LoginScreen.styles';
import { createStyles } from './VerifyScreen.styles';
import logoSource from '../../assets/images/e-canteen-logo.png';

export function VerifyScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width <= dimensions.mobileMaxWidth;

  const styles = useMemo(
    () =>
      createStyles(theme, isCompact, insets.top, (base: number) =>
        scaleByWidth(width, base),
      ),
    [theme, isCompact, insets.top, width],
  );

  const registration = useRegistration();

  const landingParameters = useLocalSearchParams<{
    mode?: string;
    oobCode?: string;
    src?: string;
  }>();

  const busy = registration.submitState === 'sending';

  const linkSent = registration.submitState === 'sent';

  const hasEmail = registration.email.trim().length > 0;

  const onVerified = useCallback(() => {
    router.replace('/(auth)/complete-profile');
  }, []);

  const onUnrecoverable = useCallback(() => {
    router.replace('/screen/verify');
  }, []);

  // Read on every render so a freshly remembered email always wins over a
  // stale value captured at mount.
  const storedPendingEmail = peekPendingRegistrationEmail();

  const pendingEmail = linkSent
    ? registration.email.trim()
    : storedPendingEmail;

  const detection = useVerificationDetection({
    pendingEmail,
    active: linkSent,
    onVerified,
    onUnrecoverable,
  });

  const forwardedRef = useRef(false);

  useEffect(() => {
    if (forwardedRef.current) {
      return;
    }

    forwardedRef.current = true;

    detection.handleLandingParameters({
      mode: landingParameters.mode,
      oobCode: landingParameters.oobCode,
    });
  }, []);

  // Strict flow: automatic resolution happens ONLY on a visit that carries
  // the marker planted in the emailed link's continue URL — proof the user
  // just came back from clicking it.
  const returnedFromEmailLink =
    String(landingParameters.src ?? '') === 'verify-return';

  const hasDirectLandingParameters =
    Boolean(landingParameters.mode) || Boolean(landingParameters.oobCode);

  const shouldAutoResolve =
    returnedFromEmailLink &&
    !hasDirectLandingParameters &&
    Boolean(storedPendingEmail);

  const autoResolveRef = useRef(false);

  useEffect(() => {
    if (autoResolveRef.current || !shouldAutoResolve) {
      return;
    }

    autoResolveRef.current = true;

    detection.reCheck();
  }, [detection, shouldAutoResolve]);

  const broadcastNavigatedRef = useRef(false);

  useEffect(() => {
    if (!linkSent) {
      broadcastNavigatedRef.current = false;
      return undefined;
    }

    const unsubscribe = subscribeToVerifyReturn(() => {
      if (broadcastNavigatedRef.current || detection.state !== 'idle') {
        return;
      }

      broadcastNavigatedRef.current = true;

      onVerified();
    });

    return unsubscribe;
  }, [linkSent, detection, onVerified]);

  useEffect(() => {
    if (!linkSent || Platform.OS !== 'web') {
      return undefined;
    }

    const recheckOnReturn = () => {
      detection.reCheck();
    };

    window.addEventListener('focus', recheckOnReturn);
    document.addEventListener('visibilitychange', recheckOnReturn);

    return () => {
      window.removeEventListener('focus', recheckOnReturn);
      document.removeEventListener('visibilitychange', recheckOnReturn);
    };
  }, [linkSent, detection]);

  const directSignInLanding =
    landingParameters.mode === 'signIn' && Boolean(landingParameters.oobCode);

  const resolvingEmailReturn =
    ((returnedFromEmailLink && !hasDirectLandingParameters) ||
      directSignInLanding) &&
    (detection.state === 'idle' || detection.state === 'verified');

  const showForm = !resolvingEmailReturn;

  const blockedAsAlreadyRegistered =
    registration.validationErrorKey === 'errorEmailAlreadyRegistered' ||
    detection.state === 'alreadyRegistered';

  return (
    <View style={styles.screen}>
      {showForm ? (
        <>
          <View style={styles.header}>
            <View style={styles.brandBadge}>
              <Image
                source={logoSource}
                style={styles.brandIcon}
                resizeMode="contain"
              />
            </View>

            <Text style={styles.brandName}>{strings.auth.appName}</Text>
          </View>

          <KeyboardAvoidingContainer
            style={styles.content}
            behavior={
              Platform.OS === 'web'
                ? undefined
                : Platform.OS === 'ios'
                  ? 'padding'
                  : 'height'
            }
          >
            <ScrollView
              contentContainerStyle={styles.contentScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.form}>
                <Pressable
                  accessibilityRole="link"
                  testID="verify-back-to-login"
                  onPress={() => {
                    if (router.canGoBack()) {
                      router.back();
                    } else {
                      router.replace('/sign-in');
                    }
                  }}
                >
                  <Text style={styles.backLink}>&lt; Back to login</Text>
                </Pressable>

                <Text style={styles.title}>Create account</Text>

                <Text style={styles.subtitle}>
                  Enter your email to get started
                </Text>

                <AppTextInput
                  label="Email address"
                  value={registration.email}
                  onChangeText={registration.onEmailChange}
                  error={
                    registration.validationErrorKey === 'errorRequired'
                      ? 'Email is required.'
                      : registration.validationErrorKey === 'errorInvalidFormat'
                        ? 'Enter a valid email address.'
                        : registration.validationErrorKey === 'errorWrongDomain'
                          ? 'Only Everest Engineering emails are accepted.'
                          : undefined
                  }
                  keyboardType="email-address"
                  autoCapitalize="none"
                  selectTextOnFocus
                  testID="register-email-input"
                />

                <View style={styles.buttonContainer}>
                  <AppButton
                    label={strings.auth.registration.sendLink}
                    loadingLabel="Sending…"
                    onPress={() => void registration.submit()}
                    disabled={busy || linkSent || !hasEmail}
                    loading={busy}
                    labelStyle={{ fontSize: SUBMIT_LABEL_SIZE }}
                  />
                </View>

                <View style={styles.hints}>
                  {linkSent ? (
                    <View style={styles.linkSentWrap} testID="verify-link-sent">
                      <View style={styles.linkSentBanner}>
                        <View style={styles.linkSentIcon}>
                          <Feather name="check" size={14} color="#fff" />
                        </View>

                        <Text style={styles.linkSentText}>
                          Verification link sent. Please check in the spam to
                          complete your profile.
                        </Text>
                      </View>

                      <Text style={styles.hint}>
                        If you haven&apos;t got the link, please recheck the
                        email.
                      </Text>
                    </View>
                  ) : null}

                  {detection.state === 'transientError' ? (
                    <View>
                      <Text style={styles.hint}>
                        {strings.auth.registration.verificationCheckFailed}
                      </Text>

                      <Pressable
                        accessibilityRole="button"
                        testID="verify-recheck"
                        onPress={() => detection.reCheck()}
                      >
                        <Text style={styles.recheckLink}>
                          {strings.auth.registration.recheckStatus}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {detection.state === 'unrecoverable' ? (
                    <Text style={styles.hint}>
                      {strings.auth.registration.verifiedEmailUnavailable}
                    </Text>
                  ) : null}

                  {blockedAsAlreadyRegistered ? (
                    <View testID="verify-already-registered">
                      <InlineWarning
                        message={
                          strings.auth.registration.emailAlreadyRegistered
                        }
                        testID="verify-already-registered-warning"
                      />

                      <View style={styles.alreadyRegisteredActions}>
                        <AppButton
                          label={strings.auth.signIn}
                          onPress={() => router.replace('/sign-in')}
                          testID="verify-go-signin"
                          labelStyle={{ fontSize: SUBMIT_LABEL_SIZE }}
                        />
                      </View>
                    </View>
                  ) : null}
                </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingContainer>
        </>
      ) : (
        <View style={styles.completingWrap} testID="verify-completing">
          <Text style={styles.completingText}>
            {strings.auth.registration.completingSignIn}
          </Text>
        </View>
      )}
    </View>
  );
}
