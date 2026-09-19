import { useEffect, useRef, useState } from 'react';
import { signInWithEmailLink } from 'firebase/auth';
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
      setError('Invalid verification link');
      return;
    }

    // Prefer the sending tab's remembered email; fall back to the email
    // carried in the link's continue URL so the link also works when opened
    // in a different browser/device (no localStorage record exists there).
    const pendingEmail =
      peekPendingRegistrationEmail() ?? email?.trim() ?? null;
    if (!pendingEmail) {
      settledRef.current = true;
      setIsProcessing(false);
      setError('Session expired. Please try registering again.');
      console.log('[reg-debug] B no email available', {
        mode,
        email,
        hasOob: Boolean(oobCode),
      });
      return;
    }

    const claimedEmail = pendingEmail;
    const code = oobCode;
    let cancelled = false;

    async function processLink(): Promise<void> {
      try {
        console.log('[reg-debug] B processLink start', {
          mode,
          oobCode: code.slice(0, 8),
          email: email ?? null,
          pendingEmail,
        });
        const availability = await checkEmailAvailability(
          claimedEmail.toLowerCase(),
        );
        if (cancelled) {
          return;
        }

        console.log('[reg-debug] B availability', availability);

        if (availability.status === 'alreadyRegistered') {
          settledRef.current = true;
          setIsProcessing(false);
          setError('This email is already registered.');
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
        console.log('[reg-debug] B link', link, 'sameSender', sameBrowserSender);
        if (sameBrowserSender) {
          // The link was opened in the same browser that sent it: hand the raw
          // link over to shared storage so the original tab can authenticate
          // when the profile is submitted (deferred, existing behavior).
          rememberPendingAuthLink(link);
        } else {
          // Different browser/device: consume the sign-in link NOW so the
          // Firebase account is created with the email verified server-side.
          // The original sending tab detects that transition through
          // registration-status and resumes via a custom-token session,
          // mirroring the same-browser outcome.
          try {
            await signInWithEmailLink(getFirebaseAuth(), claimedEmail, link);
            console.log('[reg-debug] B signInWithEmailLink OK');
          } catch (err) {
            console.log(
              '[reg-debug] B signInWithEmailLink FAILED',
              (err as Error)?.message ?? String(err),
            );
            if (!cancelled) {
              settledRef.current = true;
              setIsProcessing(false);
              setError('Session expired. Please try registering again.');
            }
            return;
          }
        }

        setVerifiedEmail(claimedEmail);
        settledRef.current = true;
        setIsProcessing(false);
        setVerifiedEmailState(claimedEmail);
      } catch (error) {
        console.log(
          '[reg-debug] B outer error',
          (error as Error)?.message ?? String(error),
        );
        if (!cancelled) {
          settledRef.current = true;
          setIsProcessing(false);
          setError('Something went wrong. Please try registering again.');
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
