import {
  applyActionCode,
  checkActionCode,
  signInWithCustomToken,
  signInWithEmailLink,
} from 'firebase/auth';
import type { RegistrationSessionResult } from '../types';
import { requestRegistrationSession } from '../../../services/registrationApi';
import { getFirebaseAuth } from '../../../services/firebase/firebase';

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

// Completing a sign-in with the emailed link proves inbox ownership, so
// Firebase marks the account emailVerified and leaves a live session — no
// hosted handler page and no extra server hop required.
export async function completeSignInFromEmailLink(
  email: string,
): Promise<void> {
  await signInWithEmailLink(
    getFirebaseAuth(),
    email,
    window.location.href,
  );
}
