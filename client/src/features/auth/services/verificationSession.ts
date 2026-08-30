import {
  applyActionCode,
  checkActionCode,
  signInWithCustomToken,
} from 'firebase/auth';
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

// The emailed SIGN-IN link landing in the app proves inbox ownership, but
// per the deferred-registration flow nothing is provisioned yet: the raw
// link is stashed so Create Account can authenticate + create the account
// with the chosen password later.
//
// On native deep links window.location.href is meaningless, so when an
// oobCode is available we reconstruct the Firebase auth-action URL that
// signInWithEmailLink expects.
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
  } else {
    rememberPendingAuthLink(window.location.href);
  }
}
