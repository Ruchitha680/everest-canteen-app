import {
  applyActionCode,
  checkActionCode,
  signInWithCustomToken,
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
