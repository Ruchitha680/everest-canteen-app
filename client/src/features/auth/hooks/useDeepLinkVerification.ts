import { useEffect, useRef, useState } from 'react';
import { signInWithEmailLink } from 'firebase/auth';
import strings from '../../../constants/strings.json';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { checkEmailAvailability } from '../../../services/registrationApi';
import {
  peekPendingRegistrationEmail,
  setVerifiedEmail,
} from '../services/verifiedEmailSource';
import { rememberPendingAuthLink } from '../services/verifiedEmailSource';

interface UseDeepLinkVerificationParams {
  mode?: string;
  oobCode?: string;
  email?: string;
}

interface UseDeepLinkVerificationResult {
  isProcessing: boolean;
  error: string | null;
  verifiedEmail: string | null;
}

export function useDeepLinkVerification({
  mode,
  oobCode,
  email,
}: UseDeepLinkVerificationParams): UseDeepLinkVerificationResult {
  const [isProcessing, setIsProcessing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmailState] = useState<string | null>(null);
  const settledRef = useRef(false);

  useEffect(() => {
    if (settledRef.current) {
      return;
    }

    if (mode !== 'signIn' || !oobCode) {
      settledRef.current = true;
      setIsProcessing(false);
      setError(strings.auth.verify.invalidLink);
      return;
    }

    const pendingEmail =
      peekPendingRegistrationEmail() ?? email?.trim() ?? null;
    if (!pendingEmail) {
      settledRef.current = true;
      setIsProcessing(false);
      setError(strings.auth.verify.sessionExpired);
      return;
    }

    const claimedEmail = pendingEmail;
    const code = oobCode;
    let cancelled = false;

    async function processLink(): Promise<void> {
      try {
        const availability = await checkEmailAvailability(
          claimedEmail.toLowerCase(),
        );
        if (cancelled) {
          return;
        }

        if (availability.status === 'alreadyRegistered') {
          settledRef.current = true;
          setIsProcessing(false);
          setError(strings.auth.registration.emailAlreadyRegistered);
          return;
        }

        const authDomain = (
          process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? ''
        ).trim();
        const apiKey = (process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '').trim();
        const link =
          `https://${authDomain}/__/auth/action` +
          `?mode=signIn` +
          `&oobCode=${encodeURIComponent(code)}` +
          `&apiKey=${encodeURIComponent(apiKey)}`;

        const sameBrowserSender =
          peekPendingRegistrationEmail()?.toLowerCase() ===
          claimedEmail.toLowerCase();
        if (sameBrowserSender) {
          rememberPendingAuthLink(link);
        } else {
          try {
            await signInWithEmailLink(getFirebaseAuth(), claimedEmail, link);
          } catch {
            if (!cancelled) {
              settledRef.current = true;
              setIsProcessing(false);
              setError(strings.auth.verify.sessionExpired);
            }
            return;
          }
        }

        setVerifiedEmail(claimedEmail);
        settledRef.current = true;
        setIsProcessing(false);
        setVerifiedEmailState(claimedEmail);
      } catch {
        if (!cancelled) {
          settledRef.current = true;
          setIsProcessing(false);
          setError(strings.auth.registration.genericError);
        }
      }
    }

    void processLink();

    return () => {
      cancelled = true;
    };
  }, [mode, oobCode, email]);

  return { isProcessing, error, verifiedEmail };
}
