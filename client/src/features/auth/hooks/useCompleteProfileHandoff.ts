import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import strings from '../../../constants/strings.json';
import { getAuthenticatedEmail } from '../../../services/firebase/firebase';
import type { CompleteAccount, VerifiedEmailSource } from '../types';
import { useSession } from '../context/SessionContext';
import { useToast } from '../../toast/context/ToastContext';
import { useDeepLinkVerification } from './useDeepLinkVerification';
import { useRegistrationForm } from './useRegistrationForm';
import {
  clearPendingRegistrationEmail,
  clearVerifiedEmail,
  deferredVerifiedEmailSource,
} from '../services/verifiedEmailSource';

interface UseCompleteProfileHandoffOptions {
  verifiedEmailSource?: VerifiedEmailSource;
  complete?: CompleteAccount;
}

export function useCompleteProfileHandoff({
  verifiedEmailSource = deferredVerifiedEmailSource,
  complete,
}: UseCompleteProfileHandoffOptions = {}) {
  const router = useRouter();
  const { setRole } = useSession();
  const toast = useToast();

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

      setRole('user');
      toast.show(strings.auth.registration.successToast, {
        header: strings.auth.registration.successToastHeader,
        type: 'success',
      });
      router.replace('/menu?role=user');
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
  };
}
