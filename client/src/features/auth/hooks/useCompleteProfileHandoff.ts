import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import strings from '../../../constants/strings.json';
import { getAuthenticatedEmail } from '../../../services/firebase/firebase';
import type { CompleteAccount, VerifiedEmailSource } from '../types';
import { useSession } from '../context/SessionContext';
import { useDeepLinkVerification } from './useDeepLinkVerification';
import { useRegistrationForm } from './useRegistrationForm';
import {
  clearPendingRegistrationEmail,
  clearVerifiedEmail,
  deferredVerifiedEmailSource,
} from '../services/verifiedEmailSource';

// How long the green success toast stays on the Complete Profile screen before
// the freshly registered member is routed to the menu.
const SUCCESS_TOAST_NAVIGATION_DELAY_MS = 1200;

interface UseCompleteProfileHandoffOptions {
  verifiedEmailSource?: VerifiedEmailSource;
  complete?: CompleteAccount;
}

/**
 * Owns the Complete Profile screen's verification handoff: resolving the
 * verified email from either a deep link or the persisted source, the
 * registration form, the missing-handoff redirect, the success toast and the
 * delayed navigation that publishes the role once the session is active.
 */
export function useCompleteProfileHandoff({
  verifiedEmailSource = deferredVerifiedEmailSource,
  complete,
}: UseCompleteProfileHandoffOptions = {}) {
  const router = useRouter();
  const { isAuthenticated, setRole } = useSession();
  const navigateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { mode, oobCode, email } = useLocalSearchParams<{
    mode?: string;
    oobCode?: string;
    email?: string;
  }>();

  const deepLink = useDeepLinkVerification({ mode, oobCode, email });
  const hasDeepLinkParams = !!(mode && oobCode);

  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [authenticatedEmail, setAuthenticatedEmail] = useState<string | null>(
    null,
  );
  const [handoffMissing, setHandoffMissing] = useState(false);
  const [pendingNavigate, setPendingNavigate] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (navigateTimerRef.current) {
        clearTimeout(navigateTimerRef.current);
        navigateTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    // A successful registration is already an active Firebase session (the
    // profile save finalized the account while signed in), so the role is not
    // discovered reactively like on a normal restore. Publish it via setRole
    // so isAuthenticated flips true and the Menu guard never bounces the
    // freshly registered member back to Sign-In. Carry the role in the URL so
    // the menu renders directly instead of bouncing through its role guard.
    if (!pendingNavigate || !isAuthenticated) {
      return;
    }
    setPendingNavigate(false);
    router.replace('/menu?role=user');
  }, [pendingNavigate, isAuthenticated, router]);

  useEffect(() => {
    if (hasDeepLinkParams) {
      return;
    }

    let active = true;

    verifiedEmailSource.getVerifiedEmail().then((email) => {
      if (active) {
        setVerifiedEmail(email);
      }
    });

    try {
      setAuthenticatedEmail(getAuthenticatedEmail());
    } catch {
      setAuthenticatedEmail(null);
    }

    return () => {
      active = false;
    };
  }, [hasDeepLinkParams, verifiedEmailSource]);

  const effectiveVerifiedEmail = hasDeepLinkParams
    ? deepLink.verifiedEmail
    : verifiedEmail;

  useEffect(() => {
    if (hasDeepLinkParams && deepLink.verifiedEmail) {
      setAuthenticatedEmail(getAuthenticatedEmail());
    }
  }, [hasDeepLinkParams, deepLink.verifiedEmail]);

  const form = useRegistrationForm({
    verifiedEmail: effectiveVerifiedEmail,
    authenticatedEmail,
    ...(complete ? { complete } : {}),
    onComplete: () => {
      clearVerifiedEmail();
      clearPendingRegistrationEmail();

      // Show the green success toast on this screen first, then step to the
      // menu so the confirmation is not swallowed by the navigation. The role
      // is published at the same moment to keep the Menu guard from bouncing
      // the freshly registered member back to Sign-In.
      setToastMessage(strings.auth.registration.successToast);
      navigateTimerRef.current = setTimeout(() => {
        navigateTimerRef.current = null;
        setRole('user');
        setPendingNavigate(true);
      }, SUCCESS_TOAST_NAVIGATION_DELAY_MS);
    },
  });

  const handleSubmit = useCallback(() => {
    if (!effectiveVerifiedEmail) {
      setHandoffMissing(true);
      router.replace('/screen/verify');
      return;
    }

    void form.submit();
  }, [form, router, effectiveVerifiedEmail]);

  const canCreateAccount =
    form.values.fullName.trim().length > 0 &&
    form.values.phoneNumber.trim().length > 0 &&
    form.values.password.length > 0 &&
    form.values.confirmPassword.length > 0;

  return {
    form,
    deepLink,
    hasDeepLinkParams,
    effectiveVerifiedEmail,
    handleSubmit,
    canCreateAccount,
    handoffMissing,
    toastMessage,
    dismissToast: useCallback(() => setToastMessage(null), []),
  };
}
