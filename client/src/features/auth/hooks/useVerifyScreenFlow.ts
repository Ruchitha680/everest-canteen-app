import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import strings from '../../../constants/strings.json';
import { useRegistration } from '../../../hooks/useRegistration';
import { useToast } from '../../toast/context/ToastContext';
import { useVerificationDetection } from './useVerificationDetection';
import { subscribeToVerifyReturn } from '../services/emailLinkHandoff';
import { peekPendingRegistrationEmail } from '../services/verifiedEmailSource';

/**
 * Owns the Verify screen's flow: the registration form state, email-link
 * auto-resolution, the return-from-link and direct-landing detection that
 * decide whether the form or the completing interstitial is shown, and the
 * one-shot toasts for "link sent" / "already registered".
 */
export function useVerifyScreenFlow() {
  const registration = useRegistration();
  const toast = useToast();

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

  const prevLinkSentRef = useRef(false);
  const prevAlreadyRegisteredRef = useRef(false);

  useEffect(() => {
    if (linkSent && !prevLinkSentRef.current) {
      toast.show(strings.auth.registration.sentLinkToast, {
        header: strings.auth.registration.sentLinkHeader,
        type: 'success',
      });
    }
    prevLinkSentRef.current = linkSent;
  }, [linkSent, toast]);

  useEffect(() => {
    if (blockedAsAlreadyRegistered && !prevAlreadyRegisteredRef.current) {
      toast.show(strings.auth.registration.emailAlreadyRegisteredToast, {
        header: strings.auth.registration.emailAlreadyRegisteredHeader,
        type: 'error',
      });
    }
    prevAlreadyRegisteredRef.current = blockedAsAlreadyRegistered;
  }, [blockedAsAlreadyRegistered, toast]);

  return {
    registration,
    detection,
    busy,
    linkSent,
    hasEmail,
    showForm,
    blockedAsAlreadyRegistered,
  };
}
