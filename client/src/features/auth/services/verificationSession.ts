import {
  applyActionCode,
  checkActionCode,
  signInWithCustomToken,
} from 'firebase/auth';
import { Platform } from 'react-native';
import type { RegistrationSessionResult } from '../types';
import { requestRegistrationSession } from '../../../services/registrationApi';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { rememberPendingAuthLink } from './verifiedEmailSource';

export async function confirmVerificationCode(
  oobCode: string,
): Promise<string | null> {
  const auth = getFirebaseAuth();
  const info = await checkActionCode(auth, oobCode);
  const recoveredEmail = info.data.email ?? null;
  await applyActionCode(auth, oobCode);
  return recoveredEmail;
}

export async function establishRegistrationSession(
  email: string,
): Promise<RegistrationSessionResult> {
  const outcome = await requestRegistrationSession(email);
  if (!outcome.ok) {
    return outcome;
  }
  try {
    await signInWithCustomToken(getFirebaseAuth(), outcome.token);
    return { ok: true };
  } catch {
    return { ok: false, kind: 'transient' };
  }
}

export async function stashEmailLinkForDeferredAuthentication(
  oobCode?: string,
): Promise<void> {
  if (oobCode) {
    const authDomain = (
      process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? ''
    ).trim();
    const apiKey = (process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '').trim();
    const link =
      `https://${authDomain}/__/auth/action` +
      `?mode=signIn` +
      `&oobCode=${encodeURIComponent(oobCode)}` +
      `&apiKey=${encodeURIComponent(apiKey)}`;
    rememberPendingAuthLink(link);
  } else if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    typeof window.location !== 'undefined'
  ) {
    // React Native aliases `window` to `global`, so `window.location` only
    // exists in the browser.
    rememberPendingAuthLink(window.location.href);
  }
}
